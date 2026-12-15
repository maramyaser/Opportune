
import json

from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import caches
from django.test import TestCase, override_settings
from django.utils import timezone

from rest_framework.test import APIClient

from rest_framework_simplejwt.tokens import (
    RefreshToken,
)

from profiles.models import UserProfile

from .models import (
    DiscoverySearch,
    DiscoveredOpportunity,
)

from .services.search_agent import (
    DiscoveryError,
    build_search_preferences,
    extract_grounded_records,
)

from .services.opportunity_validator import (
    validate_opportunities,
)


SEARCH_URL = "/api/discovery/search/"

RESULTS_URL = "/api/discovery/results/"

AI_MOCK_PATH = (
    "discovery.views.discover_opportunities"
)


def example_result():

    return {
        "title": "Example Technology Scholarship",

        "organization": "Example University",

        "opportunity_type": "scholarship",

        "description": (
            "Scholarship for technology students."
        ),

        "eligibility": "Undergraduate students",

        "location": "Rwanda",

        "benefits": "Tuition support",

        "required_documents": ["CV"],

        "deadline": (
            timezone.localdate()
            + timedelta(days=30)
        ),

        "source_url": (
            "https://example.org/scholarship"
        ),

        "source_title": "Example Scholarship",

        "match_reasons": [
            "Matches your field of study."
        ],

        "warnings": [
            "Confirm eligibility."
        ],

        "is_grounded": True,
    }


def example_discovery_response():

    return {
        "results": [
            example_result()
        ],

        "search_queries": [
            "technology scholarships Rwanda"
        ],

        "search_suggestions_html": "",
    }


@override_settings(
    DISCOVERY_DAILY_SEARCH_LIMIT=3,
    DISCOVERY_GLOBAL_DAILY_LIMIT=100,
)
class DiscoveryAPITests(TestCase):

    def setUp(self):

        caches["security"].clear()

        User = get_user_model()

        self.user = User.objects.create_user(
            username="discovery_user",

            email="discovery@example.com",

            password="TestPassword123!",
        )

        self.other_user = User.objects.create_user(
            username="other_discovery_user",

            email="other@example.com",

            password="TestPassword123!",
        )

        self.profile = UserProfile.objects.create(
            user=self.user,

            country="Rwanda",

            education_level="undergraduate",

            field_of_study="Computer Science",

            opportunity_types=[
                "scholarship",
                "internship",
            ],

            skills=["Python"],
        )

        self.client = APIClient()

        token = RefreshToken.for_user(
            self.user
        )

        self.client.credentials(
            HTTP_AUTHORIZATION=(
                f"Bearer {token.access_token}"
            )
        )

    def tearDown(self):

        caches["security"].clear()

    def test_unauthenticated_search_rejected(self):

        self.client.credentials()

        with patch(AI_MOCK_PATH) as mock_ai:

            response = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            self.assertEqual(
                response.status_code,
                401,
            )

            mock_ai.assert_not_called()

    def test_incomplete_profile_rejected(self):

        self.profile.country = ""

        self.profile.save()

        with patch(AI_MOCK_PATH) as mock_ai:

            response = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            self.assertEqual(
                response.status_code,
                400,
            )

            self.assertEqual(
                response.json()["code"],
                "profile_incomplete",
            )

            mock_ai.assert_not_called()

    def test_successful_personalized_search(self):

        with patch(AI_MOCK_PATH) as mock_ai:

            mock_ai.return_value = (
                example_discovery_response()
            )

            response = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            self.assertEqual(
                response.status_code,
                200,
                response.content,
            )

            self.assertEqual(
                response.json()["result_count"],
                1,
            )

            mock_ai.assert_called_once()

            preferences = (
                mock_ai.call_args.kwargs[
                    "preferences"
                ]
            )

            self.assertEqual(
                preferences["field_of_study"],
                "Computer Science",
            )

            self.assertEqual(
                preferences[
                    "country_of_residence"
                ],
                "Rwanda",
            )

            self.assertNotIn(
                "email",
                preferences,
            )

            self.assertNotIn(
                "username",
                preferences,
            )

            self.assertEqual(
                DiscoveredOpportunity.objects
                .count(),

                1,
            )

    def test_results_persist_without_another_search(
        self,
    ):

        with patch(AI_MOCK_PATH) as mock_ai:

            mock_ai.return_value = (
                example_discovery_response()
            )

            self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            response = self.client.get(
                RESULTS_URL
            )

            self.assertEqual(
                response.status_code,
                200,
            )

            self.assertEqual(
                len(response.json()["results"]),
                1,
            )

            mock_ai.assert_called_once()

    def test_other_users_results_are_private(self):

        other_search = (
            DiscoverySearch.objects.create(
                user=self.other_user,

                status="completed",
            )
        )

        DiscoveredOpportunity.objects.create(
            search=other_search,

            **example_result(),
        )

        response = self.client.get(
            RESULTS_URL
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response.json()["results"],
            [],
        )

    def test_daily_search_limit(self):

        with patch(AI_MOCK_PATH) as mock_ai:

            mock_ai.return_value = (
                example_discovery_response()
            )

            for _ in range(3):

                response = self.client.post(
                    SEARCH_URL,

                    {},

                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    200,
                )

            response = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            self.assertEqual(
                response.status_code,
                429,
            )

            self.assertEqual(
                mock_ai.call_count,
                3,
            )

    @override_settings(
        DISCOVERY_GLOBAL_DAILY_LIMIT=1
    )
    def test_global_search_limit(self):

        with patch(AI_MOCK_PATH) as mock_ai:

            mock_ai.return_value = (
                example_discovery_response()
            )

            first = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            second = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            self.assertEqual(
                first.status_code,
                200,
            )

            self.assertEqual(
                second.status_code,
                429,
            )

            mock_ai.assert_called_once()

    def test_existing_running_search_rejected(self):

        DiscoverySearch.objects.create(
            user=self.user,

            status="running",
        )

        with patch(AI_MOCK_PATH) as mock_ai:

            response = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            self.assertEqual(
                response.status_code,
                409,
            )

            mock_ai.assert_not_called()

    def test_ai_failure_handled(self):

        with patch(AI_MOCK_PATH) as mock_ai:

            mock_ai.side_effect = DiscoveryError(
                "AI discovery unavailable."
            )

            response = self.client.post(
                SEARCH_URL,

                {},

                format="json",
            )

            self.assertEqual(
                response.status_code,
                502,
            )

            search = (
                DiscoverySearch.objects.get(
                    user=self.user
                )
            )

            self.assertEqual(
                search.status,
                "failed",
            )

    def test_profile_changes_are_detected(self):

        DiscoverySearch.objects.create(
            user=self.user,

            status="completed",

            preferences=(
                build_search_preferences(
                    self.profile
                )
            ),
        )

        self.profile.field_of_study = "Medicine"

        self.profile.save()

        response = self.client.get(
            RESULTS_URL
        )

        self.assertTrue(
            response.json()[
                "preferences_changed"
            ]
        )


class OpportunityValidationTests(TestCase):

    def setUp(self):

        self.preferences = {
            "opportunity_types": [
                "scholarship",
            ],
        }

        self.item = example_result()

        self.item["deadline"] = (
            self.item["deadline"]
            .isoformat()
        )

        self.item["application_status"] = (
            "open"
        )

    def validate(self, items):

        return validate_opportunities(
            items,

            self.preferences,
        )

    def test_expired_opportunity_removed(self):

        self.item["deadline"] = (
            timezone.localdate()
            - timedelta(days=1)
        ).isoformat()

        self.assertEqual(
            self.validate([self.item]),
            [],
        )

    def test_duplicates_removed(self):

        self.assertEqual(
            len(
                self.validate([
                    self.item,
                    self.item.copy(),
                ])
            ),

            1,
        )

    def test_ungrounded_opportunity_removed(self):

        self.item["is_grounded"] = False

        self.assertEqual(
            self.validate([self.item]),
            [],
        )

    def test_unsafe_url_removed(self):

        self.item["source_url"] = (
            "javascript:alert(1)"
        )

        self.assertEqual(
            self.validate([self.item]),
            [],
        )

    def test_unwanted_category_removed(self):

        self.item["opportunity_type"] = "job"

        self.assertEqual(
            self.validate([self.item]),
            [],
        )

    def test_closed_opportunity_removed(self):

        self.item["application_status"] = (
            "closed"
        )

        self.assertEqual(
            self.validate([self.item]),
            [],
        )

    def test_unknown_deadline_preserved(self):

        self.item["deadline"] = None

        result = self.validate([
            self.item
        ])

        self.assertEqual(
            len(result),
            1,
        )

        self.assertIsNone(
            result[0]["deadline"]
        )


class GroundingParserTests(TestCase):

    def create_response(
        self,
        include_support=True,
        include_metadata=True,
    ):

        record = {
            "title": "Bourse d'études",

            "organization": "Example University",

            "opportunity_type": "scholarship",
        }

        text = json.dumps(
            record,

            ensure_ascii=False,
        )

        support = SimpleNamespace(
            segment=SimpleNamespace(
                part_index=0,

                start_index=0,

                end_index=len(
                    text.encode("utf-8")
                ),
            ),

            grounding_chunk_indices=[0],
        )

        metadata = SimpleNamespace(
            web_search_queries=[
                "scholarships",
            ],

            grounding_chunks=[
                SimpleNamespace(
                    web=SimpleNamespace(
                        uri=(
                            "https://example.org/"
                            "scholarship"
                        ),

                        title="Scholarship page",
                    )
                )
            ],

            grounding_supports=(
                [support]
                if include_support
                else []
            ),

            search_entry_point=None,
        )

        return SimpleNamespace(
            candidates=[
                SimpleNamespace(
                    grounding_metadata=(
                        metadata
                        if include_metadata
                        else None
                    ),

                    content=SimpleNamespace(
                        parts=[
                            SimpleNamespace(
                                text=text,

                                thought=False,
                            )
                        ]
                    ),
                )
            ]
        )

    def test_grounded_record_accepted(self):

        response = self.create_response()

        data = extract_grounded_records(
            response
        )

        self.assertEqual(
            len(data["records"]),
            1,
        )

        self.assertTrue(
            data["records"][0]["is_grounded"]
        )

        self.assertEqual(
            data["records"][0]["source_url"],

            "https://example.org/scholarship",
        )

    def test_unsupported_record_discarded(self):

        response = self.create_response(
            include_support=False
        )

        data = extract_grounded_records(
            response
        )

        self.assertEqual(
            data["records"],
            [],
        )

    def test_missing_grounding_metadata_rejected(
        self,
    ):

        response = self.create_response(
            include_metadata=False
        )

        with self.assertRaises(
            DiscoveryError
        ):

            extract_grounded_records(
                response
            )
