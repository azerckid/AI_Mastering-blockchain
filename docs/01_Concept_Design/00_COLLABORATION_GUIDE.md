# 00_COLLABORATION_GUIDE: AI-Human Synergy Standards (Advanced)
> Created: 2026-02-15 03:30
> Last Updated: 2026-02-15 12:15
> Status: Confirmed

---

## 1. Principles of Collaboration
The goal of this guide is to maximize efficiency by defining clear roles and communication patterns between human team members and AI agents.

### 1.1. Single Source of Truth (SSOT)
- Every major decision must be recorded in the `docs/` folder.
- AI must always read **AGENTS.md** and the relevant docs (e.g. Technical_Specs, Logic_Progress) before starting any implementation task.
- Humans must update documentation as soon as a pivot or new requirement is decided.

---

## 2. Team Roles & Responsibilities

| Role | Core Responsibility | Key AI Interaction |
| :--- | :--- | :--- |
| **Team Leader (The Strategist)** | Vision, Architecture, Strategic Approval, Reviewing High-risk PRs | Setting prompt standards, reviewing AI-generated implementation plans |
| **Team Member (The Expert Executor)** | Feature Implementation, Complex Debugging, Peer Code Review | Using AI as a Copilot/Pair Programmer, Managing AI tasks |
| **AI (The Knowledge & Execution Agent)** | Writing Boilerplate, Unit Tests, Documentation Drafts, First-pass PR Review | Self-Reflection check, Error Simulation, RAG-based context lookup |

**Solo or small team**: When one person (or a very small team) works with AI, the same person may fulfill both Leader and Member roles. In that case, Stage 2 (Peer) can be replaced by a self-review checklist or omitted; Stage 3 (Leader) remains the final approval before merge.

---

## 3. GitHub Interaction Workflow

### 3.1. Phase 1: Project Initiation (Team Leader & AI)
1.  **Local Init**: Team Leader initializes the project locally (e.g., `npx create-next-app`).
2.  **SSOT Establishment**:
    - Leader (with AI) creates **`AGENTS.md`** and **`docs/`** structure.
    - AI drafts the initial `01_VISION.md` and `00_COLLABORATION_GUIDE.md`.
3.  **GitHub Publishing**:
    - Leader creates a GitHub Repository.
    - Leader pushes the local setup to the `main` branch.
    - `git remote add origin [URL]` -> `git push -u origin main`

### 3.2. Phase 2: Task Distribution & Development (Team Member & AI)
1.  **Onboarding**: Team Member clones the repository.
    - `git clone [url]`
2.  **Feature Branching**: Member creates a dedicated branch for their task.
    - `git checkout -b feature/login-page`
3.  **H+AI Development**:
    - Member uses AI to write code based on the established `docs/`.
    - Member updates relevant documentation if logic changes (e.g. Technical_Specs for API/schema changes, Logic_Progress for backlog).
    - Frequent commits with clear messages. Commit format must follow the project convention (see **AGENTS.md** or [00_DEVELOPMENT_PRINCIPLES.md](../03_Technical_Specs/00_DEVELOPMENT_PRINCIPLES.md)); example: `git commit -m "feat(login): UI 구현"`

### 3.3. Phase 3: Pull Request & Verification (Member, AI, & Leader)
1.  **Pull Request**: Member pushes the branch and opens a PR on GitHub.
    - **Stage 1 (AI Auto-Review)**: 
        - **When (Trigger)**: 
            - **(Local)**: Member runs a review command before pushing.
            - **(GitHub)**: Triggered automatically by GitHub Actions.
            - **(Chat-Led)**: **Leader can explicitly trigger this by saying "코드리뷰 해줘" in the chat.** AI will then fetch the PR diff and provide a structured report.
        - **How (Scope)**: 
            - **Lint & Security**: Basic checks.
            - **Document Sync**: SSOT (Spec-Code) alignment check.
            - **Change Summary**: AI posts a summary here for the Leader to review.
    - **Stage 2 (Peer/Member)**: Other team members review for semantic logic and readability.
    - **Stage 3 (Leader)**: Team Leader reviews for architectural alignment and strategic impact.
    - **When issues are found**: Member reworks and re-pushes; persistent disagreement or architectural questions are escalated to the Leader.

### 3.4. Phase 4: Merge & Deployment (Leader)
1.  **Main Merge**: Leader merges the approved PR into `main`.
2.  **Automated CI/CD**: Merging triggers automatic deployment (e.g., Vercel / GitHub Actions).
3.  **Post-Deployment Check**: AI verifies the live URL and reports the status.

---

## 4. Role-Specific Tasks

| Interaction Point | Team Leader (Strategist) | Team Member (Expert) | AI (Engine) |
| :--- | :--- | :--- | :--- |
| **Commit Strategy** | Defines standard | Follows standard | Suggests messages |
| **Code Review** | High-level architecture | Logic & Readability | Lint & Static analysis |
| **Deployment** | Final Approval | Smoke testing | Log analysis & Fixes |

---

## 5. Team Authentication & CLI Strategy


### 5.2. Managing Shared Browser Sessions
If using a shared team Google account for specific tools:
- Use a **Dedicated Browser Profile** (Chrome Profiles) for the project. This prevents the CLI from accidentally opening your personal "Gmail/GitHub" session when you try to log into a team service.

---

## 6. Operational Excellence Rules
- **Ask before Write**: AI must never assume requirements.
- **Pre-Code Verification**: Technical confirmation right before coding (Step 3 of workflow).
- **Proactive Reporting**: Members notify Leader of AI-suggested deviations.

---

## 6. Project Context (This Repository)
- **App Directory**: Application code lives in **`web/`**; documentation and governance (e.g. AGENTS.md, `docs/`) stay at the repository root.
- **Deployment**: Use **`web/`** as the application root (e.g. Vercel Root Directory = `web`, or Build Command `cd web && npm run build`).

---

## 7. Related Documents
- **Concept_Design**: [01_VISION.md](./01_VISION.md) - Project vision and core values
- **Technical_Specs**: [00_DEVELOPMENT_PRINCIPLES.md](../03_Technical_Specs/00_DEVELOPMENT_PRINCIPLES.md) - Coding standards
- **Governance**: **AGENTS.md** (repository root) - Communication rules, approval flow, document structure

