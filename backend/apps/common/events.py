from django.utils import timezone
from dataclasses import dataclass, field
import logging
from typing import List, Callable, Dict, Any

logger = logging.getLogger(__name__)

@dataclass(kw_only=True)
class DomainEvent:

    """Base class for all domain events"""
    timestamp: float = field(default_factory=lambda: timezone.now().timestamp())



class EventBus:
    _handlers: Dict[type, List[Callable]] = {}

    @classmethod
    def subscribe(cls, event_type: type, handler: Callable):
        if event_type not in cls._handlers:
            cls._handlers[event_type] = []
        cls._handlers[event_type].append(handler)

    @classmethod
    def emit(cls, event: DomainEvent):
        event_type = type(event)
        if event_type in cls._handlers:
            for handler in cls._handlers[event_type]:
                try:
                    # In a production system, we might offload this to Celery immediately
                    handler(event)
                except Exception as e:
                    logger.error(f"Error in event handler {handler} for {event_type}: {e}")
        else:
            logger.debug(f"No handlers for event {event_type}")

# Global Event Bus instance
bus = EventBus()
