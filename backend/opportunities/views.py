
import logging
import time
from django.core.cache import caches
from rest_framework import status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.parsers import (
    JSONParser,
    MultiPartParser,
    FormParser,
)
from rest_framework.throttling import AnonRateThrottle
from rest_framework.exceptions import Throttled
from rest_framework.throttling import SimpleRateThrottle
from .services.image_extractor import (
    prepare_image,
    ImageExtractionError,
)
from .models import Opportunity
from .serializers import OpportunitySerializer
from .services.page_extractor import (
    extract_page_text,
    PageExtractionError,
)
from .services.ai_extractor import extract_opportunity_details


logger = logging.getLogger(__name__)


# ========================================
# OPPORTUNITY CRUD
# ========================================

class OpportunityViewSet(viewsets.ModelViewSet):
    serializer_class = OpportunitySerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Users can only access their own opportunities.
        return Opportunity.objects.filter(
            user=self.request.user
        ).order_by("deadline", "-created_at")

    def perform_create(self, serializer):
        # Associate new opportunities with the logged-in user.
        serializer.save(user=self.request.user)


# ========================================
# AI OPPORTUNITY EXTRACTION
# ========================================


class OpportunityExtractView(APIView):
    permission_classes = [IsAuthenticated]

    parser_classes = [
        JSONParser,
        MultiPartParser,
        FormParser,
    ]

    def post(self, request):
        url = request.data.get("url", "")
        pasted_text = request.data.get("text", "")
        uploaded_image = request.FILES.get("image")

        # Validate text input types.
        if not isinstance(url, str) or not isinstance(
            pasted_text, str
        ):
            return Response(
                {"detail": "URL and text must be strings."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        url = url.strip()
        pasted_text = pasted_text.strip()

        # Allow only one extraction input.
        input_count = sum([
            bool(url),
            bool(pasted_text),
            uploaded_image is not None,
        ])

        if input_count == 0:
            return Response(
                {
                    "detail": (
                        "Provide an opportunity URL, "
                        "pasted text, or an image."
                    ),
                    "code": "missing_input",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if input_count > 1 or len(
            request.FILES.getlist("image")
        ) > 1:
            return Response(
                {
                    "detail": (
                        "Provide only one URL, text, or image."
                    ),
                    "code": "multiple_inputs",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        total_start = time.perf_counter()

        try:
            # ----------------------------------------
            # STEP 1: PREPARE SOURCE CONTENT
            # ----------------------------------------

            fetch_start = time.perf_counter()

            source_text = ""
            source_url = ""
            page_title = ""
            image_data = None

            if uploaded_image is not None:
                image_data = prepare_image(
                    uploaded_image
                )
                input_type = "image"

            elif url:
                page = extract_page_text(url)

                source_text = page["text"]
                source_url = page["source_url"]
                page_title = page["page_title"]

                input_type = "url"

            else:
                source_text = pasted_text[:20000]
                input_type = "text"

            fetch_duration = (
                time.perf_counter() - fetch_start
            )

            # ----------------------------------------
            # STEP 2: EXTRACT WITH GEMINI
            # ----------------------------------------

            ai_start = time.perf_counter()

            if image_data is not None:
                result = extract_opportunity_details(
                    image_bytes=image_data["image_bytes"],
                    mime_type=image_data["mime_type"],
                )

            else:
                result = extract_opportunity_details(
                    page_text=source_text,
                    source_url=source_url,
                )

            ai_duration = (
                time.perf_counter() - ai_start
            )

            # Use the website title when necessary.
            if input_type == "url":
                result["title"] = (
                    result.get("title") or page_title
                )

            result["input_type"] = input_type

            # ----------------------------------------
            # STEP 3: PERFORMANCE LOGGING
            # ----------------------------------------

            total_duration = (
                time.perf_counter() - total_start
            )

            logger.info(
                "[EXTRACTION] Type: %s | "
                "Preparation: %.2fs | AI: %.2fs | "
                "Total: %.2fs",
                input_type,
                fetch_duration,
                ai_duration,
                total_duration,
            )

            # ----------------------------------------
            # STEP 4: RETURN EXTRACTED DETAILS
            # ----------------------------------------

            return Response(
                result,
                status=status.HTTP_200_OK,
            )

        except ImageExtractionError as exc:
            return Response(
                {
                    "detail": str(exc),
                    "code": "image_extraction_failed",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except PageExtractionError as exc:
            return Response(
                {
                    "detail": str(exc),
                    "code": "page_extraction_failed",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except ValueError:
            logger.warning(
                "Invalid opportunity extraction data."
            )

            return Response(
                {
                    "detail": (
                        "The opportunity details could not "
                        "be extracted correctly."
                    ),
                    "code": "invalid_extraction",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        except RuntimeError:
            logger.warning(
                "AI extraction request failed."
            )

            return Response(
                {
                    "detail": (
                        "AI extraction failed. "
                        "Please try again."
                    ),
                    "code": "ai_extraction_failed",
                },
                status=status.HTTP_502_BAD_GATEWAY,
            )

        

# ========================================
# PUBLIC LANDING PAGE AI PREVIEW
# ========================================

class PublicPreviewThrottle(AnonRateThrottle):
    cache = caches["security"]
    rate = "3/hour"
    scope = "public_opportunity_preview"

    def get_ident(self, request):
        # Do not trust client-supplied forwarding headers.
        return request.META.get("REMOTE_ADDR", "")

class PublicPreviewGlobalThrottle(SimpleRateThrottle):
    cache = caches["security"]
    rate = "100/day"
    scope = "public_opportunity_preview_global"

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": "all_visitors",
        }
    
class PublicOpportunityPreviewView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    parser_classes = [JSONParser]
    throttle_classes = [
    PublicPreviewThrottle,
    PublicPreviewGlobalThrottle,
]

    def post(self, request):
        # Keep the anonymous request small.
        try:
            content_length = int(
                request.META.get("CONTENT_LENGTH") or 0
            )
        except (TypeError, ValueError):
            return Response(
                {"detail": "Invalid request size."},
                status=400,
            )

        if content_length > 4096:
            return Response(
                {
                    "detail": (
                        "The request is too large."
                    )
                },
                status=413,
            )

        if not isinstance(request.data, dict):
            return Response(
                {
                    "detail": (
                        "Send a JSON object containing "
                        "an opportunity URL."
                    )
                },
                status=400,
            )

        url = request.data.get("url", "")

        if not isinstance(url, str):
            return Response(
                {
                    "detail": (
                        "The opportunity URL must be text."
                    )
                },
                status=400,
            )

        url = url.strip()

        if not url or len(url) > 2048:
            return Response(
                {
                    "detail": (
                        "Enter a valid opportunity URL."
                    )
                },
                status=400,
            )

        try:
            # Use the existing SSRF-protected page fetcher.
            page = extract_page_text(url)

            # Reuse the existing structured Gemini extractor.
            result = extract_opportunity_details(
                page_text=page["text"],
                source_url=page["source_url"],
            )

            # Use the page title if Gemini omits it.
            if not result.get("title"):
                result["title"] = (
                    page.get("page_title") or ""
                )

            # Only return fields needed in the public preview.
            # Do not create an Opportunity database record.
            return Response(
                {
                    "title": result.get("title", ""),
                    "organization": result.get(
                        "organization", ""
                    ),
                    "deadline": result.get("deadline"),
                    "eligibility": result.get(
                        "eligibility", ""
                    ),
                    "required_documents": result.get(
                        "required_documents", []
                    ),
                    "source_url": page["source_url"],
                    "requires_confirmation": True,
                },
                status=200,
            )

        except PageExtractionError as exc:
            logger.info(
                "Public preview page extraction rejected: %s",
                type(exc).__name__,
            )

            return Response(
                {
                    "detail": str(exc),
                    "code": "page_extraction_failed",
                },
                status=400,
            )

        except ValueError:
            logger.warning(
                "Public preview returned invalid data."
            )

            return Response(
                {
                    "detail": (
                        "We couldn't extract the details "
                        "from this page. Please try "
                        "another public opportunity link."
                    ),
                    "code": "invalid_extraction",
                },
                status=422,
            )

        except RuntimeError:
            logger.warning(
                "Public preview AI service unavailable."
            )

            return Response(
                {
                    "detail": (
                        "Our AI preview is temporarily "
                        "unavailable. Please try again later."
                    ),
                    "code": "ai_extraction_failed",
                },
                status=503,
            )

        except Exception:
            logger.exception(
                "Unexpected public preview failure."
            )

            return Response(
                {
                    "detail": (
                        "Something went wrong while "
                        "processing this opportunity."
                    ),
                    "code": "preview_unavailable",
                },
                status=503,
            )

