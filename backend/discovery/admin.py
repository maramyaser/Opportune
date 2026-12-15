
from django.contrib import admin

from .models import (
    DiscoverySearch,
    DiscoveredOpportunity,
    DiscoveryDailyQuota,
)


@admin.register(DiscoverySearch)
class DiscoverySearchAdmin(
    admin.ModelAdmin
):

    list_display = (
        "id",
        "user",
        "status",
        "result_count",
        "duration_ms",
        "created_at",
    )

    list_filter = (
        "status",
        "created_at",
    )

    search_fields = (
        "user__username",
        "user__email",
    )

    readonly_fields = (
        "user",
        "preferences",
        "status",
        "search_queries",
        "search_suggestions_html",
        "result_count",
        "duration_ms",
        "created_at",
        "completed_at",
    )

    def has_add_permission(self, request):
        return False


@admin.register(DiscoveredOpportunity)
class DiscoveredOpportunityAdmin(
    admin.ModelAdmin
):

    list_display = (
        "title",
        "organization",
        "opportunity_type",
        "deadline",
        "is_grounded",
    )

    list_filter = (
        "opportunity_type",
        "is_grounded",
    )

    search_fields = (
        "title",
        "organization",
    )

    readonly_fields = tuple(
        field.name
        for field in
        DiscoveredOpportunity._meta.fields
    )

    def has_add_permission(self, request):
        return False


@admin.register(DiscoveryDailyQuota)
class DiscoveryDailyQuotaAdmin(
    admin.ModelAdmin
):

    list_display = (
        "day",
        "count",
    )

    readonly_fields = (
        "day",
        "count",
    )

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
