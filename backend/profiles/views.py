
from django.core.cache import caches

from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from rest_framework.throttling import UserRateThrottle

from .models import UserProfile
from .serializers import UserProfileSerializer


class ProfileThrottle(UserRateThrottle):
    cache = caches["security"]
    scope = "profile"
    rate = "60/min"


class UserProfileView(generics.RetrieveUpdateAPIView):

    serializer_class = UserProfileSerializer

    permission_classes = [
        IsAuthenticated,
    ]

    throttle_classes = [
        ProfileThrottle,
    ]

    http_method_names = [
        "get",
        "patch",
        "head",
        "options",
    ]

    def get_object(self):
        """
        Retrieve or create the authenticated
        user's own profile.
        """

        profile, created = UserProfile.objects.get_or_create(
            user=self.request.user,
            defaults={
                "first_name": (
                    self.request.user.first_name
                ),
                "last_name": (
                    self.request.user.last_name
                ),
            },
        )

        self.check_object_permissions(
            self.request,
            profile,
        )

        return profile
