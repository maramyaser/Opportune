
from django.contrib.auth import get_user_model
from django.core.cache import caches
from django.test import TestCase

from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from .models import UserProfile


PROFILE_URL = "/api/profile/"


class UserProfileAPITests(TestCase):

    def setUp(self):
        caches["security"].clear()

        User = get_user_model()

        self.user = User.objects.create_user(
            username="profile_user",
            email="profile@example.com",
            password="TestPassword123!",
        )

        self.other_user = User.objects.create_user(
            username="another_user",
            email="another@example.com",
            password="TestPassword123!",
        )

        self.client = APIClient()

        token = RefreshToken.for_user(self.user)

        self.client.credentials(
            HTTP_AUTHORIZATION=(
                f"Bearer {token.access_token}"
            )
        )

    def tearDown(self):
        caches["security"].clear()

    def test_profile_created_on_first_request(self):

        self.assertFalse(
            UserProfile.objects.filter(
                user=self.user
            ).exists()
        )

        response = self.client.get(PROFILE_URL)

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertTrue(
            UserProfile.objects.filter(
                user=self.user
            ).exists()
        )

        self.assertEqual(
            response.json()["username"],
            self.user.username,
        )

    def test_profile_is_incomplete_by_default(self):

        response = self.client.get(PROFILE_URL)

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertFalse(
            response.json()["is_complete"]
        )

    def test_update_profile_preferences(self):

        payload = {
            "first_name": "Test",
            "last_name": "Student",
            "country": "Rwanda",
            "nationality": "Rwandan",
            "education_level": "undergraduate",
            "field_of_study": "Computer Science",
            "skills": [
                "Python",
                "React",
            ],
            "interests": [
                "Artificial Intelligence",
                "Software Engineering",
            ],
            "opportunity_types": [
                "scholarship",
                "internship",
            ],
            "preferred_locations": [
                "Rwanda",
                "Worldwide",
            ],
            "work_arrangement": "remote",
            "funding_preference": "fully_funded",
            "preferred_languages": [
                "English",
                "French",
            ],
        }

        response = self.client.patch(
            PROFILE_URL,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
            response.content,
        )

        profile = UserProfile.objects.get(
            user=self.user
        )

        self.assertEqual(
            profile.country,
            "Rwanda",
        )

        self.assertEqual(
            profile.field_of_study,
            "Computer Science",
        )

        self.assertEqual(
            profile.opportunity_types,
            ["scholarship", "internship"],
        )

        self.assertTrue(
            response.json()["is_complete"]
        )

    def test_partial_update_preserves_other_fields(self):

        UserProfile.objects.create(
            user=self.user,
            country="Rwanda",
            field_of_study="Computer Science",
        )

        response = self.client.patch(
            PROFILE_URL,
            {"country": "Kenya"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        profile = UserProfile.objects.get(
            user=self.user
        )

        self.assertEqual(
            profile.country,
            "Kenya",
        )

        self.assertEqual(
            profile.field_of_study,
            "Computer Science",
        )

    def test_invalid_opportunity_type_rejected(self):

        response = self.client.patch(
            PROFILE_URL,
            {
                "opportunity_types": [
                    "invalid_category",
                ],
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    def test_invalid_education_level_rejected(self):

        response = self.client.patch(
            PROFILE_URL,
            {
                "education_level": "invalid",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    def test_invalid_list_type_rejected(self):

        response = self.client.patch(
            PROFILE_URL,
            {
                "skills": "Python",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    def test_duplicate_preferences_removed(self):

        response = self.client.patch(
            PROFILE_URL,
            {
                "skills": [
                    "Python",
                    "python",
                    "React",
                    " React ",
                ],
                "opportunity_types": [
                    "job",
                    "job",
                    "internship",
                ],
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response.json()["skills"],
            ["Python", "React"],
        )

        self.assertEqual(
            response.json()["opportunity_types"],
            ["job", "internship"],
        )

    def test_excessive_preferences_rejected(self):

        response = self.client.patch(
            PROFILE_URL,
            {
                "skills": [
                    f"Skill {number}"
                    for number in range(21)
                ],
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    def test_profile_is_private_to_current_user(self):

        UserProfile.objects.create(
            user=self.other_user,
            country="Kenya",
            field_of_study="Medicine",
        )

        response = self.client.get(
            PROFILE_URL
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        self.assertEqual(
            response.json()["username"],
            self.user.username,
        )

        self.assertNotEqual(
            response.json()["field_of_study"],
            "Medicine",
        )

        response = self.client.patch(
            PROFILE_URL,
            {
                "country": "Rwanda",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            200,
        )

        other_profile = UserProfile.objects.get(
            user=self.other_user
        )

        self.assertEqual(
            other_profile.country,
            "Kenya",
        )

    def test_account_ownership_cannot_be_changed(self):

        response = self.client.patch(
            PROFILE_URL,
            {
                "user": self.other_user.id,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

    def test_protected_fields_cannot_be_modified(self):

        payload = {
            "email": "changed@example.com",
            "is_staff": True,
            "is_superuser": True,
        }

        response = self.client.patch(
            PROFILE_URL,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            400,
        )

        self.user.refresh_from_db()

        self.assertEqual(
            self.user.email,
            "profile@example.com",
        )

        self.assertFalse(self.user.is_staff)
        self.assertFalse(self.user.is_superuser)

    def test_unauthenticated_access_rejected(self):

        self.client.credentials()

        response = self.client.get(
            PROFILE_URL
        )

        self.assertEqual(
            response.status_code,
            401,
        )

        response = self.client.patch(
            PROFILE_URL,
            {"country": "Rwanda"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            401,
        )

    def test_profile_cannot_be_deleted_through_api(self):

        response = self.client.delete(
            PROFILE_URL
        )

        self.assertEqual(
            response.status_code,
            405,
        )
