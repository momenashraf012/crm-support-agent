# CRM Support Agent

A customer support CRM with a built-in AI agent. Support staff ask about tickets and customers in plain language. The agent reads live data from PostgreSQL and answers. When they ask for a change, it prepares the change, and nothing runs until a person confirms it.

The user interface is in Arabic (right to left). [اقرأ بالعربي](README.ar.md)

## Features

**For customers**

- Send a complaint without an account.
- Follow its status with a random tracking code.

**For support staff**

- Ask questions such as "Which tickets does nobody handle?" or "Summarize Karim's ticket".
- Change a ticket's status, assign it, or save a reply draft, each with a confirmation slip.
- See every step that the agent took to reach an answer.

**For admins**

- Assign any ticket to any employee.
- Review a log of all questions, with tool calls, results, duration and token usage.

## Tech stack

| Part | Tools |
|---|---|
| Backend | NestJS 12, TypeScript, Zod |
| Database | PostgreSQL 16, Prisma 7 |
| Frontend | Next.js 16, React 19 |
| AI | OpenAI Responses API, with Groq (`gpt-oss-120b`) by default |
| Tests | Vitest, Supertest |

## How it works

```mermaid
flowchart TD
  C[Customer] -->|sends a complaint| W[Next.js]
  S[Support staff] -->|asks a question| W
  W --> B[NestJS API]
  B --> A[Agent loop]
  A <-->|tool request and result| M[Language model]
  A -->|reads| D[(PostgreSQL)]
  A -->|prepares a change| P[Pending action]
  S -->|confirms| P
  P -->|runs after a second check| D
```

1. The agent picks one skill: a short Markdown file with the steps for that kind of task.
2. The model answers, or asks for a tool. The backend runs the tool and returns the result.
3. This repeats, up to 6 times, until the model has an answer.

The model has no tool that changes a ticket. It can only create a pending action, so a misleading instruction inside a customer's message cannot change a ticket by itself.

## Security

- **Human approval:** each change needs a confirmation and expires after 10 minutes. Permissions are checked when it is prepared and again when it runs.
- **Safe concurrency:** a change runs only once, and only if the ticket has not been changed since it was prepared.
- **Roles:** staff can change only their own tickets. Admins can change any ticket.
- **Sessions:** the browser keeps the token in an httpOnly cookie. Passwords are hashed with scrypt.
- **Public pages:** customers use random codes, not ticket numbers, and requests are rate limited.

## Getting started

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), Node.js 22.18 or later, and a free API key from [Groq](https://console.groq.com/keys).

**1. Start the database**

```bash
docker compose up -d
```

**2. Set up the backend**

```bash
cd backend
cp .env.example .env
```

On the Windows command prompt, use `copy` instead of `cp`.

Create a secret for the login sessions:

```bash
node -e "console.log('JWT_SECRET=' + crypto.randomUUID() + crypto.randomUUID())"
```

In `backend/.env`, replace the `JWT_SECRET` line with the output, and put your Groq key in `OPENAI_API_KEY`. Then run:

```bash
npm install
npm run db:deploy
npm run db:seed
npm run start:dev
```

**3. Start the frontend** in a second terminal, from the project folder

```bash
cd frontend
npm install
npm run dev
```

**4. Open the app**

- Staff: http://127.0.0.1:3000
- Customers: http://127.0.0.1:3000/support

### Demo accounts

The password for all of them is `demo1234`.

| Email | Role |
|---|---|
| `sara@example.com` | Agent |
| `omar@example.com` | Agent |
| `admin@example.com` | Admin |

## Agent tools

| Tool | Type |
|---|---|
| `get_ticket`, `list_tickets` | Read |
| `search_customers`, `get_customer_history` | Read |
| `get_user`, `list_users` | Read |
| `update_ticket_status`, `assign_ticket`, `save_reply_draft` | Prepare a change that needs confirmation |

To add a read tool, add one `defineTool` call in `backend/src/tools/tool-registry.service.ts`. The agent loop does not change.

## Project structure

```
backend/
  prisma/            schema, migrations and demo data
  skills/            instructions for each kind of task
  src/agent/         agent loop
  src/tools/         tool definitions
  src/actions/       pending changes, confirmation and permissions
  src/llm/           model provider
  src/memory/        conversation history
  src/logs/          record of each run
  src/support/       public complaint and tracking endpoints
frontend/
  src/app/(desk)/    staff pages: chat, tickets and logs
  src/app/support/   customer pages
```

## Tests

From the `backend` folder:

```bash
npm test
npm run test:e2e
```

The end-to-end tests need the database to be running. Both suites use a fake model, so they need no API key and cost nothing.

## Limitations

This project is made to run on a local machine, and it is not ready for production.

- The demo accounts have a public password.
- The login and complaint rate limits are shared by all visitors, because every request reaches the API through the Next.js server.
- Customers' email addresses are not verified, and no emails are sent.
- Logs contain customer data and are not deleted automatically.
- Ticket data that the agent reads is sent to the model provider.

## Credits

The idea was inspired by [ai-agent-course](https://github.com/AmrLotfy/ai-agent-course) by Amr Lotfy. The code in this repository was written separately.
