
from django.contrib import admin

from .models import UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):

    list_display = (
        "user",
        "country",
        "education_level",
        "field_of_study",
        "updated_at",
    )

    search_fields = (
        "user__username",
        "user__email",
        "country",
        "field_of_study",
    )

    list_filter = (
        "education_level",
        "work_arrangement",
        "funding_preference",
    )

    readonly_fields = (
        "created_at",
        "updated_at",
    )
