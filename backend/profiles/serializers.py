
from rest_framework import serializers

from opportunities.models import Opportunity

from .models import UserProfile


class UserProfileSerializer(serializers.ModelSerializer):

    username = serializers.CharField(
        source="user.username",
        read_only=True,
    )

    email = serializers.EmailField(
        source="user.email",
        read_only=True,
    )

    is_complete = serializers.BooleanField(
        read_only=True,
    )

    skills = serializers.ListField(
        child=serializers.CharField(max_length=100),
        max_length=20,
        required=False,
        allow_empty=True,
    )

    interests = serializers.ListField(
        child=serializers.CharField(max_length=100),
        max_length=20,
        required=False,
        allow_empty=True,
    )

    opportunity_types = serializers.ListField(
        child=serializers.ChoiceField(
            choices=Opportunity.OpportunityType.choices,
        ),
        max_length=8,
        required=False,
        allow_empty=True,
    )

    preferred_locations = serializers.ListField(
        child=serializers.CharField(max_length=100),
        max_length=15,
        required=False,
        allow_empty=True,
    )

    preferred_languages = serializers.ListField(
        child=serializers.CharField(max_length=50),
        max_length=10,
        required=False,
        allow_empty=True,
    )

    class Meta:
        model = UserProfile

        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "country",
            "nationality",
            "education_level",
            "field_of_study",
            "skills",
            "interests",
            "opportunity_types",
            "preferred_locations",
            "work_arrangement",
            "funding_preference",
            "preferred_languages",
            "is_complete",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "username",
            "email",
            "is_complete",
            "created_at",
            "updated_at",
        ]

    @staticmethod
    def clean_list(values):
        """
        Remove empty entries and duplicates while
        preserving the original order.
        """

        cleaned = []
        seen = set()

        for value in values:
            value = value.strip()

            if not value:
                continue

            normalized = value.casefold()

            if normalized not in seen:
                seen.add(normalized)
                cleaned.append(value)

        return cleaned

    def validate_skills(self, value):
        return self.clean_list(value)

    def validate_interests(self, value):
        return self.clean_list(value)

    def validate_opportunity_types(self, value):
        return self.clean_list(value)

    def validate_preferred_locations(self, value):
        return self.clean_list(value)

    def validate_preferred_languages(self, value):
        return self.clean_list(value)

    def validate(self, attrs):
        """
        Account identity must not be modified
        through the profile endpoint.
        """

        protected_fields = {
            "id",
            "user",
            "user_id",
            "username",
            "email",
            "is_staff",
            "is_superuser",
            "is_active",
            "password",
            "groups",
            "user_permissions",
            "is_complete",
            "created_at",
            "updated_at",
        }

        submitted_fields = set(self.initial_data.keys())

        blocked_fields = (
            protected_fields & submitted_fields
        )

        if blocked_fields:
            raise serializers.ValidationError({
                field: "This field cannot be modified."
                for field in sorted(blocked_fields)
            })

        unknown_fields = (
            submitted_fields - set(self.fields.keys())
        )

        if unknown_fields:
            raise serializers.ValidationError({
                field: "Unknown profile field."
                for field in sorted(unknown_fields)
            })

        return attrs
