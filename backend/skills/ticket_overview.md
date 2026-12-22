---
name: ticket_overview
description: Use when the user asks about tickets, who handles them, or a customer's past tickets.
---

# Ticket overview

1. If the user gives a customer name and no ticket number, call search_customers first and pick the matching ticket. If more than one ticket could match, ask which one.
2. For one ticket, call get_ticket. To search or count tickets, call list_tickets.
3. If the user asks who is responsible, call get_user with the ticket's assignedUserId.
4. If the user asks about the customer's past, call get_customer_history with the ticket's customerId.
5. For new tickets or tickets that nobody handles, call list_tickets with unassigned true.
6. For "my tickets", call list_tickets with the current user's id.
7. If assignedUserId is null, say that nobody is assigned yet.
