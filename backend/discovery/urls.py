
from django.urls import path

from .views import (
    DiscoverySearchView,
    DiscoveryResultsView,
)


urlpatterns = [

    path(
        "discovery/search/",

        DiscoverySearchView.as_view(),

        name="discovery-search",
    ),

    path(
        "discovery/results/",

        DiscoveryResultsView.as_view(),

        name="discovery-results",
    ),
]
