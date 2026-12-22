---
name: ticket_update
description: Use when the user asks to change, close, reopen, assign, take or transfer a ticket.
---

# Ticket update

1. If the user gives a customer name and no ticket number, call search_customers to find the ticket. If more than one could match, ask which one.
2. If the user gives an employee name, call list_users to find the id. If two employees match, ask which one.
3. "Close" means the status CLOSED, "solved" means RESOLVED, and "start" means IN_PROGRESS. If it is not clear, ask.
4. Call update_ticket_status or assign_ticket. For "give it to me", use the current user's id.
5. Tell the user what is waiting for confirmation.
