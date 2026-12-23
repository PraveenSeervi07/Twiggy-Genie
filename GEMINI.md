<!-- GSD:project-start source:PROJECT.md -->

## Project

**Twiggy Genie**

Twiggy Genie is an independent, AI-powered food ordering concierge built for the **India AI Open** competition. Rather than mimicking a Swiggy clone or a generic chatbot dashboard, it pairs an editorial, food-first discovery experience with a grounded, tool-calling AI concierge that understands dietary and allergen constraints, manages carts across six Indian cities, exposes an authenticated remote MCP server over Streamable HTTP, and executes orders only through explicit, server-enforced confirmation.

**Core Value:** A user can safely discover, compare, assemble, preview, and confirm a meal order—via web UI, conversational concierge, or remote MCP client—with **zero** unconfirmed orders and **zero** silent violations of dietary (veg, Jain, eggetarian, non-veg) or allergen constraints.

### Constraints

- **Tech stack**: Next.js (App Router), TypeScript, Node.js, SQLite + Prisma, Official MCP TypeScript SDK (`@modelcontextprotocol/sdk`), Gemini API (`@google/genai`), Tailwind CSS — aligns with project direction and local-first operation.
- **Budget**: ₹0 / free and locally runnable only — no mandatory paid APIs, SaaS databases, or paid component licenses.
- **Security**: Server-side deterministic enforcement for auth, ownership, confirmation IDs, >₹2,000 step-up confirmation, dietary/allergen safety, and prompt-injection containment.
- **Honesty & Verification**: Never claim implementation, passing tests, or dataset authenticity without executable evidence.
- **Design**: No copying paid templates/effects blindly; evaluate MotionSites AI, React Bits, 21st.dev, and Web Effects for license, compatibility, perf, and a11y before any integration.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:STACK.md -->

## Technology Stack

Technology stack not yet documented. Will populate after codebase mapping or first phase.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

| Skill | Description | Path |
|-------|-------------|------|
| api-design-principles | Master REST and GraphQL API design principles to build intuitive, scalable, and maintainable APIs that delight developers and stand the test of time. | `.agents/skills/api-design-principles/SKILL.md` |
| api-security-best-practices | Implement secure API design patterns including authentication, authorization, input validation, rate limiting, and protection against common API vulnerabilities | `.agents/skills/api-security-best-practices/SKILL.md` |
| database-architect | Expert database architect specializing in data layer design from scratch, technology selection, schema modeling, and scalable database architectures. | `.agents/skills/database-architect/SKILL.md` |
| frontend-design | Design and implement a distinctive frontend within the product’s existing brand, accessibility, performance and framework constraints. | `.agents/skills/frontend-design/SKILL.md` |
| mcp-builder | Create MCP (Model Context Protocol) servers that enable LLMs to interact with external services through well-designed tools. The quality of an MCP server is measured by how well it enables LLMs to accomplish real-world tasks. | `.agents/skills/mcp-builder/SKILL.md` |
| nodejs-backend-patterns | Comprehensive guidance for building scalable, maintainable, and production-ready Node.js backend applications with modern frameworks, architectural patterns, and best practices. | `.agents/skills/nodejs-backend-patterns/SKILL.md` |
| react-patterns | Modern React patterns and principles. Hooks, composition, performance, TypeScript best practices. | `.agents/skills/react-patterns/SKILL.md` |
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
