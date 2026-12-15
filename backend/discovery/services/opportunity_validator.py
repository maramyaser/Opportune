
import ipaddress
import re
from datetime import date
from urllib.parse import urlsplit

from django.utils import timezone


ALLOWED_TYPES = {
    "internship",
    "scholarship",
    "job",
    "grant",
    "fellowship",
    "competition",
    "volunteering",
    "other",
}


def clean_text(value, max_length=2000):

    if not isinstance(value, str):
        return ""

    return value.strip()[:max_length]


def clean_list(value, max_items=10, max_length=250):

    if not isinstance(value, list):
        return []

    cleaned = []

    for item in value:

        text = clean_text(item, max_length)

        if text and text not in cleaned:
            cleaned.append(text)

        if len(cleaned) >= max_items:
            break

    return cleaned


def is_safe_source_url(value):
    """
    Validate URLs for display.

    This function does not fetch the URL or prove
    that its destination is publicly accessible.
    """

    if not isinstance(value, str):
        return False

    if (
        not value
        or len(value) > 4096
        or any(ord(c) <= 32 for c in value)
        or "\\" in value
    ):
        return False

    try:
        parsed = urlsplit(value)

        if parsed.scheme not in {"https", "http"}:
            return False

        if not parsed.hostname:
            return False

        if parsed.username or parsed.password:
            return False

        if parsed.port not in {None, 80, 443}:
            return False

        hostname = parsed.hostname.lower().rstrip(".")

        if (
            hostname == "localhost"
            or hostname.endswith(".localhost")
            or hostname.endswith(".local")
            or hostname.endswith(".internal")
            or "." not in hostname
        ):
            return False

        try:
            ipaddress.ip_address(hostname)

            # Source links should use normal web domains,
            # not direct IP addresses.
            return False

        except ValueError:
            pass

        return True

    except (ValueError, UnicodeError):
        return False


def parse_deadline(value):
    """
    Accept only complete ISO calendar dates.
    Unknown deadlines remain unknown.
    """

    if not isinstance(value, str):
        return None

    if not re.fullmatch(
        r"\d{4}-\d{2}-\d{2}",
        value,
    ):
        return None

    try:
        return date.fromisoformat(value)

    except ValueError:
        return None


def normalized_identity(value):

    return " ".join(
        re.findall(
            r"\w+",
            value.casefold(),
        )
    )


def validate_opportunities(
    items,
    preferences,
    max_results=8,
):
    """
    Filter grounded recommendations before saving.

    Each item must already have an associated
    provider-returned grounding source.
    """

    results = []
    seen = set()

    today = timezone.localdate()

    preferred_types = set(
        preferences.get(
            "opportunity_types",
            [],
        )
    )

    for item in items:

        if not isinstance(item, dict):
            continue

        title = clean_text(
            item.get("title"),
            255,
        )

        organization = clean_text(
            item.get("organization"),
            255,
        )

        if not title:
            continue

        source_url = item.get(
            "source_url",
            "",
        )

        if not is_safe_source_url(source_url):
            continue

        if item.get("is_grounded") is not True:
            continue

        opportunity_type = clean_text(
            item.get("opportunity_type"),
            20,
        ).lower()

        if opportunity_type not in ALLOWED_TYPES:
            continue

        if (
            preferred_types
            and opportunity_type
            not in preferred_types
        ):
            continue

        deadline = parse_deadline(
            item.get("deadline")
        )

        # Exclude opportunities with known
        # deadlines in the past.
        if deadline and deadline < today:
            continue

        # Exclude listings explicitly identified
        # as closed.
        if item.get("application_status") == "closed":
            continue

        identity = (
            normalized_identity(title),
            normalized_identity(organization),
        )

        if identity in seen:
            continue

        seen.add(identity)

        warnings = clean_list(
            item.get("warnings"),
            max_items=5,
        )

        if deadline is None:
            warnings.append(
                "Application deadline is unconfirmed."
            )

        if item.get("application_status") != "open":
            warnings.append(
                "Current application status is unconfirmed."
            )

        warnings.append(
            "Review the original source to confirm "
            "eligibility and application details."
        )

        results.append({
            "title": title,

            "organization": organization,

            "opportunity_type": opportunity_type,

            "description": clean_text(
                item.get("description"),
                2000,
            ),

            "eligibility": clean_text(
                item.get("eligibility"),
                1500,
            ),

            "location": clean_text(
                item.get("location"),
                255,
            ),

            "benefits": clean_text(
                item.get("benefits"),
                1500,
            ),

            "required_documents": clean_list(
                item.get("required_documents"),
                max_items=15,
            ),

            "deadline": deadline,

            "source_url": source_url,

            "source_title": clean_text(
                item.get("source_title"),
                255,
            ),

            "match_reasons": clean_list(
                item.get("match_reasons"),
                max_items=5,
            ),

            "warnings": list(
                dict.fromkeys(warnings)
            ),

            "is_grounded": True,
        })

        if len(results) >= max_results:
            break

    return results
