
from django.conf import settings
from django.db import models


class DiscoverySearch(models.Model):

    class Status(models.TextChoices):
        RUNNING = "running", "Running"
        COMPLETED = "completed", "Completed"
        FAILED = "failed", "Failed"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="discovery_searches",
    )

    preferences = models.JSONField(
        default=dict,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.RUNNING,
    )

    search_queries = models.JSONField(
        default=list,
        blank=True,
    )

    # Provider-generated Google Search suggestions.
    search_suggestions_html = models.TextField(
        blank=True,
    )

    result_count = models.PositiveIntegerField(
        default=0,
    )

    duration_ms = models.PositiveIntegerField(
        default=0,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-created_at"]

        indexes = [
            models.Index(
                fields=["user", "created_at"]
            ),
            models.Index(
                fields=["created_at", "status"]
            ),
        ]

    def __str__(self):
        return (
            f"Discovery {self.pk} - "
            f"{self.user.username}"
        )


class DiscoveredOpportunity(models.Model):

    search = models.ForeignKey(
        DiscoverySearch,
        on_delete=models.CASCADE,
        related_name="results",
    )

    title = models.CharField(
        max_length=255,
    )

    organization = models.CharField(
        max_length=255,
        blank=True,
    )

    opportunity_type = models.CharField(
        max_length=20,
        choices=[
            ("internship", "Internship"),
            ("scholarship", "Scholarship"),
            ("job", "Job"),
            ("grant", "Grant"),
            ("fellowship", "Fellowship"),
            ("competition", "Competition"),
            ("volunteering", "Volunteering"),
            ("other", "Other"),
        ],
        default="other",
    )

    description = models.TextField(
        blank=True,
    )

    eligibility = models.TextField(
        blank=True,
    )

    location = models.CharField(
        max_length=255,
        blank=True,
    )

    benefits = models.TextField(
        blank=True,
    )

    required_documents = models.JSONField(
        default=list,
        blank=True,
    )

    deadline = models.DateField(
        null=True,
        blank=True,
    )

    # Exact provider-returned citation URL.
    source_url = models.URLField(
        max_length=4096,
    )

    source_title = models.CharField(
        max_length=255,
        blank=True,
    )

    match_reasons = models.JSONField(
        default=list,
        blank=True,
    )

    warnings = models.JSONField(
        default=list,
        blank=True,
    )

    is_grounded = models.BooleanField(
        default=False,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.title


class DiscoveryDailyQuota(models.Model):
    """
    Database-backed global discovery quota.

    A shared database counter avoids relying on
    separate process-local cache counters.
    """

    day = models.DateField(
        unique=True,
    )

    count = models.PositiveIntegerField(
        default=0,
    )

    def __str__(self):
        return f"{self.day}: {self.count}"
