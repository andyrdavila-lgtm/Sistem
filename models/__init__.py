from .base import db, User, Client
from .base import db, User, Client, ProductCategory, Product, InventoryAdjustment
from .contribution import Contribution
# models/__init__.py
from .base import db
from .base import (
    User, Client, BusinessType, Module, UserModule, ClientModuleAssignment,
    Subclient, ClientModule, ProductCategory, Product, InventoryAdjustment,
    FinanceCustomer, SavingsAccount, Loan, Transaction, Payment,
    DigitalMenu, MenuSection, MenuItem, MenuView, MenuRating, Order, OrderItem
)

# Importar modelos CRM por separado para evitar circularidad
from .crm import (
    Contact, Conversation, Message, Campaign, CampaignContact, 
    ChannelConfig, CRMStats
)

__all__ = [
    'db', 'User', 'Client', 'BusinessType', 'Module', 'UserModule', 
    'ClientModuleAssignment', 'Subclient', 'ClientModule', 'ProductCategory', 
    'Product', 'InventoryAdjustment', 'FinanceCustomer', 'SavingsAccount', 
    'Loan', 'Transaction', 'Payment', 'DigitalMenu', 'MenuSection', 
    'MenuItem', 'MenuView', 'MenuRating', 'Order', 'OrderItem', 'Contact', 
    'Conversation', 'Message', 'Campaign', 'CampaignContact', 'ChannelConfig', 
    'CRMStats'
]

__all__ = ['db', 'User', 'Client']

