from .models import BusinessRule, DynamicValue

class RuleEngine:
    @staticmethod
    def evaluate_all(obj):
        """
        Evaluates all active rules for the given object.
        """
        # Find schema for this object
        from django.contrib.contenttypes.models import ContentType
        from .models import EntitySchema
        
        ct = ContentType.objects.get_for_model(obj)
        entity_schema = EntitySchema.objects.filter(base_content_type=ct, is_active=True).first()
        
        if not entity_schema:
            return
            
        rules = BusinessRule.objects.filter(entity=entity_schema, is_active=True)
        for rule in rules:
            if RuleEngine.check_conditions(rule, obj):
                RuleEngine.execute_actions(rule, obj)

    @staticmethod
    def check_conditions(rule, obj):
        for condition in rule.conditions.all():
            # Get value (either from base field or dynamic)
            val = getattr(obj, condition.field_name, None)
            if val is None:
                # Check dynamic values
                d_val = DynamicValue.objects.filter(
                    content_type=ContentType.objects.get_for_model(obj),
                    entity_id=obj.id,
                    field__name=condition.field_name
                ).first()
                if d_val:
                    val = d_val.value

            # Compare
            if not RuleEngine.compare(val, condition.operator, condition.value):
                return False
        return True

    @staticmethod
    def compare(val, operator, target):
        if operator == 'eq': return val == target
        if operator == 'gt': return val > target
        if operator == 'lt': return val < target
        if operator == 'contains': return target in str(val)
        return False

    @staticmethod
    def execute_actions(rule, obj):
        for action in rule.actions.all():
            if action.action_type == 'set_field':
                field = action.config.get('field')
                value = action.config.get('value')
                setattr(obj, field, value)
                obj.save()
            elif action.action_type == 'flag_project':
                # Custom logic for flagging
                obj.status = 'FLAGGED'
                obj.save()

class DashboardService:
    @staticmethod
    def get_widget_data(widget):
        """
        Выполняет агрегацию данных на основе конфигурации виджета.
        """
        from django.db.models import Sum, Count, Avg
        
        entity_model = widget.datasource.base_content_type.model_class()
        config = widget.configuration
        
        # Основные настройки
        group_by = config.get('group_by') # Поле для группировки (напр. 'subsidiary__name')
        metric_field = config.get('metric_field', 'id') # Поле для расчета
        agg_type = config.get('aggregation', 'count') # sum, count, avg
        
        queryset = entity_model.objects.all()
        
        # Применяем агрегацию
        if agg_type == 'sum':
            agg_func = Sum(metric_field)
        elif agg_type == 'avg':
            agg_func = Avg(metric_field)
        else:
            agg_func = Count(metric_field)

        if group_by:
            data = queryset.values(group_by).annotate(value=agg_func).order_by('-value')
            return {
                'labels': [item[group_by] for item in data],
                'values': [float(item['value']) for item in data]
            }
        else:
            # Одиночное значение (Metric Card)
            value = queryset.aggregate(result=agg_func)['result'] or 0
            return {'value': float(value)}

class DynamicFormService:
    @staticmethod
    def get_dynamic_data(obj):
        """
        Возвращает схему полей и текущие значения для объекта.
        """
        from django.contrib.contenttypes.models import ContentType
        from .models import EntitySchema, FieldSchema, DynamicValue
        
        ct = ContentType.objects.get_for_model(obj)
        schema = EntitySchema.objects.filter(base_content_type=ct, is_active=True).first()
        
        if not schema:
            return []
            
        fields = schema.fields.all().order_by('order')
        values = {dv.field_id: dv.value for dv in DynamicValue.objects.filter(content_type=ct, entity_id=obj.id)}
        
        result = []
        for f in fields:
            result.append({
                'id': f.id,
                'name': f.name,
                'label': f.label,
                'type': f.field_type,
                'required': f.is_required,
                'value': values.get(f.id, f.default_value),
                'options': f.options
            })
        return result
