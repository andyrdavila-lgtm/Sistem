# models/__init__.py
from .base import (
    db, User, Client, BusinessType, Module, UserModule, ClientModuleAssignment,
    Subclient, ClientModule, ProductCategory, Product, InventoryAdjustment,
    FinanceCustomer, SavingsAccount, Loan, Transaction, Payment,
    DigitalMenu, MenuSection, MenuItem, MenuView, MenuRating, Order, OrderItem,
    Campaign, Contribution, Commitment, LoanCharge
)

from .crm import (
    Contact, Conversation, Message, CRMCampaign, CampaignContact,
    ChannelConfig, CRMStats
)

__all__ = [
    'db', 'User', 'Client', 'BusinessType', 'Module', 'UserModule',
    'ClientModuleAssignment', 'Subclient', 'ClientModule', 'ProductCategory',
    'Product', 'InventoryAdjustment', 'FinanceCustomer', 'SavingsAccount',
    'Loan', 'Transaction', 'Payment', 'DigitalMenu', 'MenuSection',
    'MenuItem', 'MenuView', 'MenuRating', 'Order', 'OrderItem',
    'Campaign', 'Contribution', 'Commitment', 'LoanCharge',
    'Contact', 'Conversation', 'Message', 'CRMCampaign', 'CampaignContact',
    'ChannelConfig', 'CRMStats'
]
