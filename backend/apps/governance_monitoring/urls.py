from django.urls import path
from .views import ExecutiveControlRoomView, GovernanceTimelineView

urlpatterns = [
    path('control-room/', ExecutiveControlRoomView.as_view(), name='executive-control-room'),
    path('timeline/', GovernanceTimelineView.as_view(), name='governance-timeline'),
]
