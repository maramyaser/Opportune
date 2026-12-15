
import logging
import time

from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import caches
from django.db import transaction
from django.utils import timezone

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView

from profiles.models import UserProfile

from .models import (
    DiscoverySearch,
    DiscoveredOpportunity,
    DiscoveryDailyQuota,
)

from .serializers import (
    DiscoverySearchSerializer,
)

from .services.search_agent import (
    DiscoveryError,
    build_search_preferences,
    discover_opportunities,
)


logger = logging.getLogger(__name__)


# ========================================
# REQUEST THROTTLING
# ========================================

class DiscoverySearchThrottle(
    UserRateThrottle
):

    cache = caches["security"]

    scope = "discovery_search"

    rate = "5/min"


class DiscoveryResultsThrottle(
    UserRateThrottle
):

    cache = caches["security"]

    scope = "discovery_results"

    rate = "60/min"


# ========================================
# SEARCH QUOTA
# ========================================

class SearchLimitError(Exception):
    pass


class SearchInProgressError(Exception):
    pass


def reserve_search(user, preferences):
    """
    Reserve a search before contacting Gemini.

    Database row locks serialize quota updates
    in production PostgreSQL.
    """

    today = timezone.localdate()

    now = timezone.now()

    stale_before = (
        now - timedelta(minutes=5)
    )

    User = get_user_model()

    with transaction.atomic():

        # Serialize concurrent searches from the
        # same authenticated user.
        User.objects.select_for_update().get(
            pk=user.pk
        )

        # Recover stale running searches.
        DiscoverySearch.objects.filter(
            user=user,

            status=(
                DiscoverySearch.Status.RUNNING
            ),

            created_at__lt=stale_before,

        ).update(
            status=(
                DiscoverySearch.Status.FAILED
            ),

            completed_at=now,
        )

        if DiscoverySearch.objects.filter(
            user=user,

            status=(
                DiscoverySearch.Status.RUNNING
            ),

        ).exists():

            raise SearchInProgressError(
                "A discovery search is already "
                "in progress."
            )

        daily_count = (
            DiscoverySearch.objects.filter(
                user=user,

                created_at__date=today,

            ).count()
        )

        if (
            daily_count >=
            settings.DISCOVERY_DAILY_SEARCH_LIMIT
        ):

            raise SearchLimitError(
                "Your daily discovery search "
                "limit has been reached."
            )

        quota, _ = (
            DiscoveryDailyQuota.objects
            .get_or_create(
                day=today
            )
        )

        quota = (
            DiscoveryDailyQuota.objects
            .select_for_update()
            .get(pk=quota.pk)
        )

        if (
            quota.count >=
            settings.DISCOVERY_GLOBAL_DAILY_LIMIT
        ):

            raise SearchLimitError(
                "The platform has reached its "
                "daily AI discovery limit."
            )

        search = DiscoverySearch.objects.create(
            user=user,

            preferences=preferences,

            status=(
                DiscoverySearch.Status.RUNNING
            ),
        )

        quota.count += 1

        quota.save(
            update_fields=["count"]
        )

        return search


# ========================================
# DISCOVERY SEARCH ENDPOINT
# ========================================

class DiscoverySearchView(APIView):

    permission_classes = [
        IsAuthenticated,
    ]

    throttle_classes = [
        DiscoverySearchThrottle,
    ]

    def post(self, request):

        profile = (
            UserProfile.objects
            .filter(user=request.user)
            .first()
        )

        if not profile or not profile.is_complete:

            return Response(
                {
                    "detail": (
                        "Complete your profile "
                        "before discovering "
                        "opportunities."
                    ),

                    "code": "profile_incomplete",
                },

                status=(
                    status.HTTP_400_BAD_REQUEST
                ),
            )

        preferences = build_search_preferences(
            profile
        )

        try:

            search = reserve_search(
                user=request.user,

                preferences=preferences,
            )

        except SearchLimitError as exc:

            return Response(
                {
                    "detail": str(exc),

                    "code": (
                        "discovery_limit_reached"
                    ),
                },

                status=(
                    status
                    .HTTP_429_TOO_MANY_REQUESTS
                ),
            )

        except SearchInProgressError as exc:

            return Response(
                {
                    "detail": str(exc),

                    "code": (
                        "discovery_in_progress"
                    ),
                },

                status=(
                    status.HTTP_409_CONFLICT
                ),
            )

        started_at = time.perf_counter()

        try:

            discovery_data = (
                discover_opportunities(
                    preferences=preferences
                )
            )

            duration_ms = int(
                (
                    time.perf_counter()
                    - started_at
                ) * 1000
            )

            with transaction.atomic():

                search = (
                    DiscoverySearch.objects
                    .select_for_update()
                    .get(pk=search.pk)
                )

                # Do not save outdated results if
                # this search was already abandoned.
                if (
                    search.status !=
                    DiscoverySearch.Status.RUNNING
                ):

                    raise DiscoveryError(
                        "The discovery search "
                        "has expired."
                    )

                opportunities = [
                    DiscoveredOpportunity(
                        search=search,
                        **item,
                    )

                    for item in (
                        discovery_data["results"]
                    )
                ]

                DiscoveredOpportunity.objects.bulk_create(
                    opportunities
                )

                search.status = (
                    DiscoverySearch.Status.COMPLETED
                )

                search.search_queries = (
                    discovery_data["search_queries"]
                )

                search.search_suggestions_html = (
                    discovery_data[
                        "search_suggestions_html"
                    ]
                )

                search.result_count = len(
                    opportunities
                )

                search.duration_ms = (
                    duration_ms
                )

                search.completed_at = (
                    timezone.now()
                )

                search.save(
                    update_fields=[
                        "status",
                        "search_queries",
                        "search_suggestions_html",
                        "result_count",
                        "duration_ms",
                        "completed_at",
                    ]
                )

            serializer = (
                DiscoverySearchSerializer(
                    search
                )
            )

            return Response(
                serializer.data,

                status=status.HTTP_200_OK,
            )

        except DiscoveryError as exc:

            DiscoverySearch.objects.filter(
                pk=search.pk,

                status=(
                    DiscoverySearch.Status.RUNNING
                ),

            ).update(
                status=(
                    DiscoverySearch.Status.FAILED
                ),

                completed_at=timezone.now(),

                duration_ms=int(
                    (
                        time.perf_counter()
                        - started_at
                    ) * 1000
                ),
            )

            return Response(
                {
                    "detail": str(exc),

                    "code": "discovery_failed",
                },

                status=(
                    status.HTTP_502_BAD_GATEWAY
                ),
            )

        except Exception as exc:

            logger.error(
                "Discovery persistence failed: %s",

                type(exc).__name__,
            )

            DiscoverySearch.objects.filter(
                pk=search.pk,

                status=(
                    DiscoverySearch.Status.RUNNING
                ),

            ).update(
                status=(
                    DiscoverySearch.Status.FAILED
                ),

                completed_at=timezone.now(),
            )

            return Response(
                {
                    "detail": (
                        "Could not complete the "
                        "discovery search."
                    ),

                    "code": "discovery_failed",
                },

                status=(
                    status
                    .HTTP_500_INTERNAL_SERVER_ERROR
                ),
            )


# ========================================
# LATEST DISCOVERY RESULTS
# ========================================

class DiscoveryResultsView(APIView):

    permission_classes = [
        IsAuthenticated,
    ]

    throttle_classes = [
        DiscoveryResultsThrottle,
    ]

    def get(self, request):

        search = (
            DiscoverySearch.objects

            .filter(
                user=request.user,

                status=(
                    DiscoverySearch.Status
                    .COMPLETED
                ),
            )

            .prefetch_related("results")

            .order_by("-created_at")

            .first()
        )

        today = timezone.localdate()

        searches_used = (
            DiscoverySearch.objects.filter(
                user=request.user,

                created_at__date=today,

            ).count()
        )

        remaining = max(
            0,

            settings.DISCOVERY_DAILY_SEARCH_LIMIT
            - searches_used,
        )

        quota = {
            "daily_limit": (
                settings
                .DISCOVERY_DAILY_SEARCH_LIMIT
            ),

            "searches_used": searches_used,

            "searches_remaining": remaining,
        }

        if search is None:

            return Response({
                "search": None,
                "results": [],
                "quota": quota,
            })

        data = DiscoverySearchSerializer(
            search
        ).data

        # Hide opportunities with known deadlines
        # that have passed since the search.
        data["results"] = [
            item
            for item in data["results"]

            if (
                item["days_remaining"] is None
                or item["days_remaining"] >= 0
            )
        ]

        data["result_count"] = len(
            data["results"]
        )

        profile = (
            UserProfile.objects
            .filter(user=request.user)
            .first()
        )

        preferences_changed = (
            profile is None
            or build_search_preferences(profile)
            != search.preferences
        )

        return Response({
            "search": data,

            "results": data["results"],

            "quota": quota,

            "preferences_changed": (
                preferences_changed
            ),
        })
