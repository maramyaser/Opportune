
from django.utils import timezone

from rest_framework import serializers

from .models import (
    DiscoverySearch,
    DiscoveredOpportunity,
)


class DiscoveredOpportunitySerializer(
    serializers.ModelSerializer
):

    days_remaining = (
        serializers.SerializerMethodField()
    )

    class Meta:

        model = DiscoveredOpportunity

        fields = [
            "id",
            "title",
            "organization",
            "opportunity_type",
            "description",
            "eligibility",
            "location",
            "benefits",
            "required_documents",
            "deadline",
            "days_remaining",
            "source_url",
            "source_title",
            "match_reasons",
            "warnings",
            "is_grounded",
            "created_at",
        ]

        read_only_fields = fields

    def get_days_remaining(self, obj):

        if obj.deadline is None:
            return None

        return (
            obj.deadline -
            timezone.localdate()
        ).days


class DiscoverySearchSerializer(
    serializers.ModelSerializer
):

    results = DiscoveredOpportunitySerializer(
        many=True,
        read_only=True,
    )

    class Meta:

        model = DiscoverySearch

        fields = [
            "id",
            "status",
            "search_queries",
            "search_suggestions_html",
            "result_count",
            "duration_ms",
            "created_at",
            "completed_at",
            "results",
        ]

        read_only_fields = fields
