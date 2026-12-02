---
name: token-optimization
description: Reduce unnecessary context, token consumption, repeated repository exploration and redundant tool calls during software engineering tasks. Use when planning or executing substantial coding tasks, auditing context usage, or improving Codex memory.
---

# Token Optimization Skill

## Objective

Complete engineering tasks with the minimum unnecessary token consumption while preserving quality, correctness and reliability.

## 1. Before Starting

- Identify the exact user objective.
- Read AGENTS.md.
- Consult MEMORY.md when the task requires project knowledge.
- Identify the relevant module.
- Check whether the required information is already documented.

Do not automatically read every documentation file.

## 2. Repository Exploration

- Search for relevant symbols before opening files.
- Inspect targeted sections.
- Follow imports and dependencies only when necessary.
- Avoid repeatedly reading unchanged files.
- Avoid exploring unrelated modules.

## 3. Documentation

- Use MEMORY.md as a navigation index.
- Open architecture.md only when architecture matters.
- Open decisions.md when a technical decision is relevant.
- Open current-state.md when project status matters.
- Open known-issues.md when debugging or changing affected functionality.

Do not load all documentation for a small task.

## 4. Tool Efficiency

Before each tool call, ask:

1. What information is missing?
2. Is that information already available?
3. Is this tool necessary?
4. Can one targeted call replace several broad calls?

Avoid redundant searches and unnecessary agent handoffs.

## 5. Coding

- Make the smallest effective change.
- Avoid unrelated refactoring.
- Reuse existing components and utilities.
- Avoid unnecessary dependencies.
- Do not repeat previously completed investigation.

## 6. Testing

Run only relevant tests during focused development.

Run broader validation when the scope or risk requires it.

Never claim a test passed unless it was executed successfully.

## 7. Memory Updates

Update project memory only when durable knowledge changes.

Good memory candidates:

- Architecture changes.
- Important technical decisions.
- New development conventions.
- Important discovered constraints.
- Verified recurring problems.

Do not store:

- Temporary thoughts.
- Repeated explanations.
- Full conversation histories.
- Secrets.
- Information already documented elsewhere.

## 8. Final Response

Keep the final response concise:

- Summary.
- Files changed.
- Tests performed.
- Remaining concerns.

## 9. Core Principle

Use the smallest relevant context that is sufficient to complete the task correctly.

Never sacrifice engineering quality merely to reduce token count.