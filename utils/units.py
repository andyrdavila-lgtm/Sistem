# utils/units.py
from models import UnitOfMeasure
from decimal import Decimal

def convert_units(quantity, from_unit_id, to_unit_id):
    """
    Convierte quantity desde la unidad from_unit_id a to_unit_id.
    Ambas deben existir y ser de la misma categoría.
    """
    if from_unit_id == to_unit_id:
        return quantity
    
    from_unit = UnitOfMeasure.query.get(from_unit_id)
    to_unit = UnitOfMeasure.query.get(to_unit_id)
    
    if not from_unit or not to_unit:
        raise ValueError("Invalid unit ID")
    
    if from_unit.category != to_unit.category:
        raise ValueError(f"Cannot convert between {from_unit.category} and {to_unit.category}")
    
    # Convertir a la unidad base de from_unit
    base_qty = Decimal(str(quantity)) * from_unit.conversion_factor
    # Convertir de la unidad base de to_unit a to_unit
    result = base_qty / to_unit.conversion_factor
    return result

def convert_to_base(quantity, unit_id):
    """Convierte quantity a la unidad base de esa unidad."""
    unit = UnitOfMeasure.query.get(unit_id)
    if not unit:
        raise ValueError("Invalid unit ID")
    return Decimal(str(quantity)) * unit.conversion_factor
