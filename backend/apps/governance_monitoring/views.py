from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import permissions
from .selectors import GovernanceSelectors
from .serializers import (
    GovernanceOverviewSerializer, 
    BottleneckSerializer, 
    RiskExposureSerializer
)

class ExecutiveControlRoomView(APIView):
    """
    Unified entry point for the Executive Control Room.
    Provides real-time telemetry across all governance dimensions.
    """
    permission_classes = [permissions.IsAuthenticated] # In real app: IsExecutive/IsBoard

    def get(self, request):
        overview = GovernanceSelectors.get_overview_stats()
        bottlenecks = GovernanceSelectors.get_bottlenecks()
        risk = GovernanceSelectors.get_risk_exposure()
        
        return Response({
            "overview": GovernanceOverviewSerializer(overview).data,
            "bottlenecks": BottleneckSerializer(bottlenecks).data,
            "risk_exposure": RiskExposureSerializer(risk).data,
            "timestamp": timezone.now()
        })

class GovernanceTimelineView(APIView):
    """
    Exposes a unified stream of governance-critical events.
    """
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        # Implementation for real-time feed
        # Querying ApprovalHistory and EscalationLog joined by timestamp
        return Response({"stream": []})

from django.utils import timezone
