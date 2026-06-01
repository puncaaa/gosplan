from rest_framework import serializers

class GovernanceOverviewSerializer(serializers.Serializer):
    active_workflows_count = serializers.IntegerField()
    status_distribution = serializers.ListField()
    sla_breach_rate = serializers.FloatField()
    escalation_count_24h = serializers.IntegerField()

class BottleneckSerializer(serializers.Serializer):
    stalled_workflows = serializers.ListField()
    role_latency_metrics = serializers.ListField()

class RiskExposureSerializer(serializers.Serializer):
    high_risk_in_review_count = serializers.IntegerField()
    critical_approvals = serializers.ListField()

class RealTimeEventSerializer(serializers.Serializer):
    timestamp = serializers.DateTimeField()
    event_type = serializers.CharField()
    description = serializers.CharField()
    severity = serializers.CharField()
