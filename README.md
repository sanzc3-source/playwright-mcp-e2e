# Playwright MCP E2E Automation Framework

[![Playwright Tests](https://github.com/sanzc3-source/playwright-mcp-e2e/actions/workflows/playwright.yml/badge.svg?branch=main)](https://github.com/sanzc3-source/playwright-mcp-e2e/actions/workflows/playwright.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-000000.svg)](LICENSE)

Enterprise-grade, scalable end-to-end test automation framework built with Playwright and TypeScript. It tests the [Cypress Real World App](https://github.com/cypress-io/cypress-realworld-app) (a banking-style web app with a REST backend) across three browsers and the API layer, runs everything in Docker, and runs in parallel on Jenkins.

The agentic part of the workflow uses Playwright's planner, generator and healer agents, driven by Claude Code over MCP inside an isolated, firewalled container. A person approves every change that lands in the repository.

## Contents

1. [What This Project Demonstrates](#1-what-this-project-demonstrates)
2. [Results at a Glance](#2-results-at-a-glance)
3. [Architecture](#3-architecture)
4. [Test Coverage](#4-test-coverage)
5. [Repository Layout](#5-repository-layout)
6. [Run It Yourself](#6-run-it-yourself)
7. [CI/CD](#7-cicd)
8. [Agent-Assisted Test Authoring](#8-agent-assisted-test-authoring)
9. [Test Evidence](#9-test-evidence)
10. [Known Limitations](#10-known-limitations)
11. [License](#11-license)

## 1. What This Project Demonstrates

| Area | What is in the repository |
|---|---|
| Test strategy | API-first: 19 API tests plus 9 browser tests that each run on 3 browsers |
| Design | Page Object Model, custom Playwright fixtures, a typed API client |
| Speed and stability | One UI login per run (saved session), database seeded once, retries on CI only |
| Environments | The framework and the app under test both run in containers, wired by Docker Compose |
| Parallel CI | Jenkins pipeline that splits the suite into 3 shards, each in its own isolated stack |
| Reporting | HTML report, JUnit XML for Jenkins trends, traces on first retry, screenshots and video on failure |
| Agentic authoring | Claude Code running Playwright's planner, generator and healer agents over MCP, in a firewalled container, with human approval for every write. The agent definitions carry the project's Page Object Model rules, so agent-written tests match the hand-written ones |

No real credentials are used anywhere. The tests sign in as the sample user that ships with the Real World App. `.env` files and saved sessions are excluded by `.gitignore`.

## 2. Results at a Glance

| Item | Value |
|---|---|
| Total tests in a full run | 47 |
| Setup project | 1 (seed the database, log in once) |
| API tests | 19 across 5 files |
| Browser tests | 9 per browser, on Chromium, Firefox and WebKit (27 runs) |
| Jenkins shards | 3, each with its own app and runner stack |
| Test count shown by Jenkins | 49, because the setup project runs once in each shard (47 + 2 extra) |

Screenshots of passing runs are in [Test evidence](#9-test-evidence).

## 3. Architecture

### 3.1 Test Run Wiring

The `playwright` container waits until the app container reports healthy. The setup project seeds the database through the backend (`POST /testData/seed` on port 3001) and logs in once through the frontend. Every other test reuses that saved session, so no test repeats the login. Test outputs (HTML report, JUnit XML, traces, and screenshots and video on failure) are written to `playwright-report/` and `test-results/`.

**Diagram 1: How One Test Run Is Wired**

![Wiring of one test run: tests, fixtures, page objects and the app under test in Docker Compose](docs/images/architecture-test-run.png)

Diagram source: [docs/diagrams/test-run.mmd](docs/diagrams/test-run.mmd)

### 3.2 Parallel Execution on Jenkins

Each shard is a complete, separate Compose stack (its own app, its own database, its own runner), so shards cannot interfere with each other. Start times are staggered so the three app cold starts do not compete at the same moment.

**Diagram 2: Jenkins Pipeline With Three Parallel Shards**

![Jenkins pipeline: three staggered shards, each in its own stack](docs/images/architecture-jenkins.png)

Diagram source: [docs/diagrams/jenkins-shards.mmd](docs/diagrams/jenkins-shards.mmd)

### 3.3 Agent Workflow With Human Gates

The agents work inside an isolated dev container with a default-deny firewall. They can explore freely there, but nothing is written to the repository without a person approving it, and they cannot commit or push.

**Diagram 3: Agent Workflow With Human Approval Gates**

![Agent workflow: planner, generator and healer with human approval gates](docs/images/architecture-agents.png)

Diagram source: [docs/diagrams/agent-workflow.mmd](docs/diagrams/agent-workflow.mmd)

### 3.4 Design Decisions

| Decision | Reason |
|---|---|
| API-first coverage | API tests are faster and less flaky than UI tests, so most checks live there |
| One UI login, saved to `playwright/.auth/user.json` | Avoids repeating the sign-in form in every test. Only `tests/auth.setup.ts` touches it |
| Seed the database in the setup project | A fresh backend has no users. The seed call retries until the backend is ready, because a started container is not yet a ready app |
| Compose health check gates the runner | The runner container starts only after both ports 3000 and 3001 answer |
| Retries only on CI (`retries: 2`) | Local runs fail fast and show real problems. CI absorbs rare infrastructure noise |
| Trace on first retry, video and screenshot on failure only | Evidence when something fails, no disk cost when everything passes |
| `testIdAttribute: 'data-test'` | The Real World App uses `data-test`, not Playwright's default `data-testid` |
| Three reporters (html, junit, list) | HTML for people, JUnit XML for Jenkins trends, list for live terminal output |
| Isolated stack per shard | Shards cannot share state, so results do not depend on shard order |
| Page Object rules written into the agent definitions | Agent-written tests look like hand-written ones, and a new screen gets a new page object instead of locators inside the spec |

## 4. Test Coverage

| Project | Files | Tests | What it covers |
|---|---|---|---|
| `setup` | `tests/auth.setup.ts` | 1 | Seeds the database, logs in once, saves the session |
| `api` | `tests/api/*.spec.ts` (5 files) | 19 | Bank accounts, transactions, users, notifications, authenticated request check |
| `chromium` | `tests/ui`, `tests/auth-check.spec.ts`, `tests/seed.spec.ts` | 9 | Sign in, bank account create and delete, form validation, mocked API responses, payments |
| `firefox` | same as chromium | 9 | Same tests, Firefox |
| `webkit` | same as chromium | 9 | Same tests, WebKit |

Total: 1 + 19 + 27 = 47 tests.

Examples of what the API tests check:

| Endpoint | Check |
|---|---|
| `GET /bankAccounts` | Returns a list for the authenticated user |
| `POST /bankAccounts`, then `DELETE /bankAccounts/:id` | An account can be created and removed |
| `GET /users/:userId` for another user | Returns 401 |
| `GET /users/profile/:username` | Returns public fields only |
| `POST /notifications/bulk`, `GET`, `PATCH` | A notification starts unread, then is marked read |

### 4.1 Test Data

How the suite creates, isolates and cleans up its data:

| Question | Answer |
|---|---|
| Where does the starting data come from? | `tests/auth.setup.ts` calls the app's `POST /testData/seed` endpoint once per run, then logs in once as the sample user that ships with the Real World App. It retries every 2 seconds, up to 45 times, until the backend is ready |
| Do tests depend on each other? | No. Tests that only read use the seeded data (for example the API list and get-one tests). Tests that write create their own records first |
| How are names kept unique? | UI tests add `Date.now()` to the bank name or payment description, so parallel workers and repeated runs do not collide and each test finds only its own record |
| How do tests clean up? | The UI delete test creates its own account and then deletes it. The API delete test also creates the account it deletes. Beyond that the environment is thrown away: Jenkins removes each shard's containers and volumes at the end of the shard (`down -v`), so every build starts from a fresh app and database |
| How are hard-to-trigger states covered? | By mocking. `tests/ui/bankAccountsMocked.spec.ts` intercepts the `ListBankAccount` GraphQL call to return an empty list or a failure, and lets every other request through |
| What about credentials? | The tests use only the sample user from the Real World App. There are no real credentials, and the saved session in `playwright/.auth/` is excluded by `.gitignore` |

One exception: the API create test uses the fixed name `Test Bank` and does not remove the account, which is safe only because each CI run starts from a fresh database.

## 5. Repository Layout

### 5.1 Folder Tree

```
playwright-mcp-e2e/
|-- tests/
|   |-- auth.setup.ts              one UI login, saves the session
|   |-- seed.spec.ts               start-here test for the agents
|   |-- auth-check.spec.ts         proves the saved session works
|   |-- api/                       5 API spec files (19 tests)
|   `-- ui/                        5 UI spec files (7 tests per browser)
|-- src/
|   |-- api/ApiClient.ts           thin wrapper over the request context
|   |-- fixtures/                  authedPage and apiClient fixtures
|   `-- pages/                     Page Objects
|-- specs/                         test plans written by the planner agent
|-- docs/
|   |-- images/                    architecture diagrams and test evidence
|   `-- diagrams/                  text sources of the architecture diagrams
|-- .claude/                       agent definitions and permission rules
|-- .devcontainer/                 isolated container and firewall script
|-- ci/jenkins/                    Jenkins lab (Dockerfile and Compose file)
|-- .github/workflows/             GitHub Actions workflow
|-- Jenkinsfile                    3-shard parallel pipeline
|-- docker-compose.yml             app under test plus Playwright runner
|-- docker-compose.jenkins.yml     Jenkins override (shard arguments, no ports)
|-- Dockerfile                     Playwright runner image
|-- playwright.config.ts           projects, reporters, retries, workers
|-- .mcp.json                      Playwright MCP server for the agents
|-- package.json                   dependencies
|-- LICENSE
`-- README.md
```

### 5.2 What Each File Contains

**Tests (`tests/`)**

| File | Contents |
|---|---|
| `auth.setup.ts` | Seeds the database (retries every 2 seconds, up to 45 times, until the backend is ready), logs in once as the sample user through the UI, and saves the session |
| `seed.spec.ts` | Start-here test used by the agents: opens the home page already logged in |
| `auth-check.spec.ts` | Confirms the saved session lands on the home page without using the sign-in form |
| `api/api-check.spec.ts` | 1 test: the API request context is authenticated |
| `api/bankAccounts.spec.ts` | 4 tests: list, get one, create, delete |
| `api/transactions.spec.ts` | 6 tests: list, contacts feed, public feed, create a payment, get one, update a request status |
| `api/users.spec.ts` | 7 tests: list, search, create without auth, own profile, 401 for another user's id, public profile fields only, update own profile |
| `api/notifications.spec.ts` | 1 test: bulk create, shows as unread, mark as read |
| `ui/signIn.spec.ts` | 1 test: starts logged out, valid credentials redirect to the home page |
| `ui/bankAccounts.spec.ts` | 2 tests: a created account appears in the list, a deleted account is marked as deleted |
| `ui/bankAccountsMocked.spec.ts` | 2 tests: empty state when the API returns no accounts, and a failed request looks the same as the empty state |
| `ui/bankAccountValidation.spec.ts` | 1 test: required-field errors after blur (generated by the generator agent under the Page Object rules, with no locators of its own, and checked by the healer agent) |
| `ui/transactions.spec.ts` | 1 test: pay a user, see the confirmation and the payment in the Mine feed |

**Framework code (`src/`)**

| File | Contents |
|---|---|
| `api/ApiClient.ts` | One place for GET, POST, PATCH and DELETE calls on the request context |
| `fixtures/auth.fixture.ts` | `authedPage`: a page that is already logged in and on the home page |
| `fixtures/api.fixture.ts` | `apiContext` and `apiClient`: an authenticated request context for the backend on port 3001, using the same saved session |
| `pages/BasePage.ts` | Base class shared by every Page Object, with a `goto` helper |
| `pages/SignInPage.ts` | Open the sign-in page, fill the form, submit |
| `pages/BankAccountPage.ts` | Open the create dialog, fill and submit it, find an account row by bank name, delete an account, plus locators for the three form fields, the Save button, the heading and the validation messages |
| `pages/TransactionPage.ts` | The new-transaction flow: pick a user, enter amount and note, pay, read the confirmation, open the Mine tab |

**Configuration, containers and CI**

| File | Contents |
|---|---|
| `playwright.config.ts` | Projects (`setup`, `api`, `chromium`, `firefox`, `webkit`), reporters, retries, workers, trace, video and screenshot rules, the `data-test` test id, and the local app start |
| `package.json`, `package-lock.json` | Playwright Test 1.63, TypeScript and Node types, locked versions |
| `tsconfig.json` | Strict TypeScript settings |
| `Dockerfile` | Test runner image, built on Playwright's official image |
| `docker-compose.yml` | Two services (`sut` and `playwright`), the health check, the shared network, and the report folders |
| `docker-compose.jenkins.yml` | Override for Jenkins: no host ports, shard arguments passed in, no report mounts |
| `.dockerignore`, `.gitignore` | Keep dependencies, reports, saved sessions, environment files and local settings out of images and out of git |
| `Jenkinsfile` | Clone the app, run 3 staggered shards in parallel, publish JUnit results, archive reports |
| `ci/jenkins/Dockerfile` | Jenkins image with Git, the Docker CLI and the Compose plugin |
| `ci/jenkins/docker-compose.yml` | Runs Jenkins on `127.0.0.1:8090` with a persistent volume and the Docker socket |
| `.github/workflows/playwright.yml` | GitHub Actions run on push and pull request to `main` |

**Agents and documentation**

| File | Contents |
|---|---|
| `.claude/agents/` | Definitions of the planner, generator and healer agents (3 files), including the Page Object Model rules |
| `.claude/settings.json` | Permission rules: 46 blocked, 5 ask-first |
| `.mcp.json` | Registers the Playwright MCP server |
| `.devcontainer/Dockerfile` | Isolated container image: Playwright base, firewall tools, pinned Claude Code CLI |
| `.devcontainer/devcontainer.json` | Non-root user, Docker volumes, network capabilities for the firewall, runs the firewall at start |
| `.devcontainer/init-firewall.sh` | The default-deny firewall script |
| `specs/bank-accounts-plan.md` | The planner's 15 scenarios: list, create and delete bank accounts |
| `specs/README.md` | Placeholder describing the specs folder |
| `docs/images/` | Architecture diagrams and test evidence screenshots |
| `docs/diagrams/` | Text sources of the diagrams, so they can be edited and regenerated |

## 6. Run It Yourself

### 6.1 Prerequisites

| Tool | Version | Needed for |
|---|---|---|
| Git | any recent | Cloning both repositories |
| Docker with Compose | Compose v2.24 or newer (the Jenkins override file uses `!reset`) | Options A and C, and the app under test in Option B |
| Node.js | 22.x | Option B only |

Ports 3000 and 3001 must be free on your machine, because the app under test uses them.

### 6.2 Folder Layout (Required)

The framework expects the app under test in a folder next to it. Clone both into the same parent folder:

```bash
mkdir playwright-lab
cd playwright-lab
git clone --depth 1 --branch develop https://github.com/sanzc3-source/cypress-realworld-app.git
git clone https://github.com/sanzc3-source/playwright-mcp-e2e.git
cd playwright-mcp-e2e
```

Result:

```
playwright-lab/
|-- cypress-realworld-app/     the app under test (fork, develop branch)
`-- playwright-mcp-e2e/        this repository
```

### 6.3 Option A: Everything in Docker (Recommended, Nothing to Install Except Docker)

This builds the app and the test runner, waits for the app to be healthy, runs all 47 tests, then exits with the test result as its exit code.

```bash
docker compose up --build --abort-on-container-exit --exit-code-from playwright
```

The first run is slower because Docker builds both images. When it finishes, the reports are in `playwright-report/` and `test-results/` inside the repository folder. Clean up with:

```bash
docker compose down -v
```

### 6.4 Option B: Tests on Your Machine, App in Docker

```bash
npm ci
npx playwright install
npx playwright test
```

Before the tests start, `playwright.config.ts` starts the app with Docker Compose from the sibling folder and waits up to 3 minutes for port 3000. If the app is already running, it is reused. To stop the app afterwards:

```bash
docker compose -f ../cypress-realworld-app/docker-compose.yml down
```

Useful variations:

```bash
npx playwright test --project=chromium
npx playwright test --project=api
npx playwright test tests/ui/signIn.spec.ts
npx playwright test --list
```

The base URL defaults to `http://localhost:3000`. To point at a different address, set `BASE_URL` in your shell before running.

### 6.5 Option C: Jenkins Lab With 3 Parallel Shards

1. Start Jenkins (it listens on `127.0.0.1:8090` only):

   ```bash
   cd ci/jenkins
   docker compose up -d --build
   ```

2. Get the first-time admin password:

   ```bash
   docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
   ```

3. Open `http://localhost:8090`, paste the password, choose "Install suggested plugins", and create an admin user.
4. Create a job: New Item, name `playwright-mcp-e2e`, type Pipeline.
5. Under Pipeline, set Definition to "Pipeline script from SCM", SCM to Git, Repository URL to `https://github.com/sanzc3-source/playwright-mcp-e2e.git`, Branch to `*/main`, Script Path to `Jenkinsfile`. Save.
6. Click Build Now.
7. Do not run another copy of the app on ports 3000 or 3001 on the same machine while shards are running. Shards compete for CPU and memory, and the extra stacks can cause timeouts.

### 6.6 Reading the Results

| Where | What you get |
|---|---|
| `playwright-report/index.html` | Full HTML report. Open it in a browser. For traces, run `npx playwright show-report` instead, which serves it over HTTP |
| `test-results/junit.xml` | JUnit XML, the same file Jenkins uses for trends |
| Jenkins build page, Test Result | Pass and fail counts and history |
| Jenkins build page, Artifacts | One `shard-N/playwright-report` folder per shard. Download the ZIP and open `index.html` |

### 6.7 Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `port is already allocated` on 3000 or 3001 | Another copy of the app is running | Run `docker ps`, stop the other stack, run again |
| `Backend never became ready to seed the database` | The app container is still starting or is unhealthy | Check `docker compose logs sut` and run again |
| Page timeouts on Jenkins only | Several stacks competing on one machine | Stop other containers during builds, or reduce the shard count in the `Jenkinsfile` |
| Jenkins shows an HTML report as blank | Jenkins applies a strict Content Security Policy to artifacts | Download the artifacts and open the report locally |

## 7. CI/CD

| | Jenkins (primary) | GitHub Actions (secondary) |
|---|---|---|
| Definition | `Jenkinsfile` | `.github/workflows/playwright.yml` |
| Trigger | Manual (Build Now), branch `main` | Push or pull request to `main` |
| Execution | 3 parallel shards, each its own Compose stack, `--workers=1 --retries=2` | One Compose run on a hosted runner |
| Results | JUnit trends plus archived per-shard HTML reports | Reports uploaded as a build artifact for 30 days |

Jenkins notes:

- The lab runs as a Docker container on the developer's machine, bound to localhost.
- The Jenkins container mounts the host Docker socket so it can start the Compose stacks. That gives it control of the host's Docker, so use this setup for a local lab only.
- Shards run on one machine here. On real infrastructure, each shard would run on its own agent.

### 7.1 Reporting

Reporting is built into the Playwright Test runner, so no separate reporting library is needed. One run produces three outputs:

| Output | Produced by | Used for |
|---|---|---|
| Live list in the terminal | `list` reporter | Watching a run, and the Jenkins console log |
| `playwright-report/` HTML report | `html` reporter (it never opens a browser by itself) | Reading results, steps and failure evidence |
| `test-results/junit.xml` | `junit` reporter | Pass and fail counts and trends in Jenkins |

Failure evidence is configured in `playwright.config.ts`: a trace on the first retry, video kept only for failed tests, and a screenshot only on failure.

How it flows on Jenkins:

1. Each shard writes its reports inside its own runner container.
2. When the shard ends, even if it failed, the pipeline copies the reports out with `docker cp` into a `shard-N/` folder.
3. After all shards finish, the pipeline publishes every `shard-*/test-results/junit.xml` as test results, which gives pass and fail counts and history per build.
4. It also archives `shard-*/**`, so each shard's HTML report can be downloaded.

On GitHub Actions, the reports are uploaded as a build artifact for 30 days.

Limit: results are published per shard, not as one merged HTML report. Playwright's `blob` reporter and `merge-reports` command can combine shards into one report. That is not built here.

## 8. Agent-Assisted Test Authoring

Playwright 1.63 includes three test agents. Remember them as Plan, Generate, Heal:

| Agent | Job |
|---|---|
| Planner | Explores the running app and writes a test plan |
| Generator | Turns one scenario from the plan into a Playwright spec |
| Healer | Runs failing tests, finds the cause and repairs them |

Claude Code is the agent runtime that runs them. It is installed in the dev container (the version is pinned in `.devcontainer/Dockerfile`), and all three agents are configured to use the Sonnet model. They reach the browser through Playwright's MCP server (`npx playwright run-test-mcp-server`, configured in `.mcp.json`). The agent definitions are in `.claude/agents/`.

What each one produced in this repository:

| Agent | Result |
|---|---|
| Planner | Explored the Bank Accounts flows and saved a 15-scenario plan: `specs/bank-accounts-plan.md` |
| Generator | Wrote the required-field validation test from scenario 2.3: `tests/ui/bankAccountValidation.spec.ts`. The first version used raw locators, so the agent rules were changed and the test was generated again as a Page Object test (see 8.1) |
| Healer | Repaired a deliberately broken locator (a button name) without weakening the assertion. In a second proof it fixed a broken Save button locator inside the page object and left the test file untouched |

### 8.1 Page Object Rules for the Agents

The first test the generator wrote had its locators inside the spec, which did not match the hand-written tests. The agent definitions in `.claude/agents/` now carry the project's conventions:

| Agent | Rule |
|---|---|
| Planner | Reads `src/pages/` before planning. Under each scenario it lists the page objects and methods that can be reused and the new ones that are needed. It writes no code or locators in the plan |
| Generator | Reads the existing page objects and the `authedPage` fixture. Writes tests that call page object methods only, with no raw locators in the spec. If a locator or action is missing, it adds it to the matching page object, or creates a new page object that extends `BasePage` for a new screen. It may change only files in `src/pages/` and its own test file |
| Healer | Fixes a failing locator where it lives, in the page object, and never replaces a page object call with a raw locator. It never weakens an assertion and never skips a test with `test.skip` or `test.fixme`. If it cannot fix a test with confidence, it stops and reports |

Page object edits are still ask-first (`Edit` and `Write` are on the ask list), so a person reads every locator change before it is written. The "only `src/pages/`" limit is an instruction to the agent, not a permission rule, so the review step is what enforces it.

Result: the regenerated validation test has no locators of its own, `BankAccountPage` gained locators for the three form fields, the Save button, the heading and the validation messages, and the full suite passed (47 tests on Chromium, Firefox and WebKit).

### 8.2 The Walls and Rules

| Layer | Setting |
|---|---|
| Container | `.devcontainer/`: non-root user, only this repository mounted |
| Network | `init-firewall.sh`: default-deny firewall. Allowed: DNS, the app on host ports 3000 and 3001, and `api.anthropic.com`, `claude.ai` and `platform.claude.com` on port 443 |
| Credentials | The agent's sign-in lives in a Docker volume inside the container, never in the repository |
| Blocked (46 rules) | `git commit` and `git push`, reading `.env` and saved sessions, cookie, storage, route, tracing, video and evaluate tools, and all other connectors and plugins |
| Ask first (5 rules) | `planner_save_plan`, `planner_submit_plan`, `generator_write_test`, `Edit`, `Write` |
| Allowed without asking | Nothing is on a permanent allow list. Read-only actions inside the container run as the agent needs them |

Rules are evaluated deny first, then ask, then allow. Blocked tools are hidden from the agent entirely. Output is never merged automatically: a person reviews the files, commits and pushes, and the normal pipeline then validates the result.

## 9. Test Evidence

Screenshots of real runs of this repository.

**Jenkins: Green Build on `main`, Three Parallel Shards**

![Jenkins build with three parallel shards](docs/images/jenkins-build-green.png)

**Jenkins: Test Results (49 Tests, Because the Setup Project Runs Once Per Shard)**

![Jenkins test result summary](docs/images/jenkins-test-results.png)

**Playwright HTML Report: All 47 Tests Passed (Full Local Run)**

![Playwright report summary](docs/images/playwright-report-summary.png)

**Playwright HTML Report: One API Test With Its Steps**

![Playwright report test detail](docs/images/playwright-report-api-test.png)

## 10. Known Limitations

- WebKit stalled inside the isolated dev container, so the three-browser results come from running on the host machine and on Jenkins. The dev container is used only for the agents.
- The firewall script resolves the allowed service addresses once, when the container starts. If those addresses change while it is running, restart the container.
- The agents can propose an edit to any file in the repository. Approval is per edit, and there are no path-specific rules yet. Keeping the generator inside `src/pages/` depends on its instructions and on review.
- Review `git status` after every generator run. In one run, `tests/seed.spec.ts` was replaced with Playwright's blank template and the generator's setup step reported that it could not find the seed test, so the test was written from the plan and the page object and then verified by running it. The file was restored from git.
- Jenkins shards share one machine in this lab, so the machine's capacity limits how many shards run reliably.
- The suite targets one application (the Real World App) and one seeded sample user.

## 11. License

MIT. See [LICENSE](LICENSE).
