
from django.conf import settings
from django.db import models


class UserProfile(models.Model):

    class EducationLevel(models.TextChoices):
        UNSPECIFIED = "", "Not specified"
        HIGH_SCHOOL = "high_school", "High school"
        UNDERGRADUATE = "undergraduate", "Undergraduate"
        GRADUATE = "graduate", "Graduate"
        MASTERS = "masters", "Master's"
        PHD = "phd", "PhD"
        PROFESSIONAL = "professional", "Professional"

    class WorkArrangement(models.TextChoices):
        ANY = "any", "Any"
        REMOTE = "remote", "Remote"
        ON_SITE = "on_site", "On-site"
        HYBRID = "hybrid", "Hybrid"

    class FundingPreference(models.TextChoices):
        ANY = "any", "Any funding"
        FULLY_FUNDED = "fully_funded", "Fully funded"
        PAID = "paid", "Paid opportunities"

    # Account relationship.

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="profile",
    )

    # Personal information.

    first_name = models.CharField(
        max_length=100,
        blank=True,
    )

    last_name = models.CharField(
        max_length=100,
        blank=True,
    )

    country = models.CharField(
        max_length=100,
        blank=True,
    )

    nationality = models.CharField(
        max_length=100,
        blank=True,
    )

    # Academic and professional information.

    education_level = models.CharField(
        max_length=30,
        choices=EducationLevel.choices,
        blank=True,
        default="",
    )

    field_of_study = models.CharField(
        max_length=150,
        blank=True,
    )

    skills = models.JSONField(
        default=list,
        blank=True,
    )

    interests = models.JSONField(
        default=list,
        blank=True,
    )

    # Discovery preferences.

    opportunity_types = models.JSONField(
        default=list,
        blank=True,
    )

    preferred_locations = models.JSONField(
        default=list,
        blank=True,
    )

    work_arrangement = models.CharField(
        max_length=20,
        choices=WorkArrangement.choices,
        default=WorkArrangement.ANY,
    )

    funding_preference = models.CharField(
        max_length=20,
        choices=FundingPreference.choices,
        default=FundingPreference.ANY,
    )

    preferred_languages = models.JSONField(
        default=list,
        blank=True,
    )

    # Timestamps.

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    updated_at = models.DateTimeField(
        auto_now=True,
    )

    @property
    def is_complete(self):
        return bool(
            self.country.strip()
            and self.education_level
            and self.field_of_study.strip()
            and self.opportunity_types
        )

    def __str__(self):
        return f"Profile of {self.user.username}"
