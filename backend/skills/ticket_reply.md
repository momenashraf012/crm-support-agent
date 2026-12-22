---
name: ticket_reply
description: Use when the user asks to write, draft or save a reply to a customer about a ticket.
---

# Ticket reply

1. Call get_ticket to read the ticket first. If you only have a customer name, call search_customers to find the ticket.
2. Write a short, polite and professional reply to the customer, in the language of the ticket.
3. Do not promise refunds, dates or fixes that are not in the data.
4. If the user asks to save the reply, call save_reply_draft with the full text.
5. Say that this is a draft. Never claim that it was sent.
