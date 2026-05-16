# Testing Guide

This submission is **backend-first** and is intended to be evaluated primarily through the API layer.

Reviewers can test the system in either of these ways:

1. **Run locally from source**
2. **Use the hosted Swagger UI for quick review**

## Live API Documentation

Interactive Swagger API documentation is available here:

- [Swagger UI](https://spapi.davelhw.com/api/v1/docs#/)

The hosted Swagger UI is provided as a convenience for reviewers.  
The canonical submission remains the source code in this repository.

---

## What Is In Scope

This submission focuses on:

- NestJS backend architecture
- API design
- validation and controlled error handling
- business rules
- locker and parcel lifecycle behavior
- interactive testing via Swagger UI

Intentionally out of core scope for this submission:

- full production terminal UI
- full admin dashboard UI
- advanced frontend flows beyond API testing needs

---

## Reviewer Options

### Option 1: Review via Hosted Swagger UI

For the fastest evaluation path, open:

- [https://spapi.davelhw.com/api/v1/docs#/](https://spapi.davelhw.com/api/v1/docs#/)

This allows reviewers to:

- inspect available endpoints
- review request and response contracts
- authenticate where required
- execute requests directly from the browser

### Option 2: Run Locally

Reviewers may also run the project locally and use the local Swagger UI exposed by the application.

---

## Local Setup

Install dependencies:

```bash
pnpm install
```

Configure environment variables as required by the project.

Apply database migrations:

```bash
pnpm prisma migrate dev
```

Start the application:

```bash
pnpm start:dev
```

Once running locally, open the Swagger UI at the configured docs route.

Example local base URL:

```text
http://localhost:3330
```

If Swagger is enabled locally, the docs URL will follow the configured route for this application.

---

## Recommended Test Flow

The following sequence is the fastest way to verify the main functional paths of the system.

### 1. Confirm the API is reachable

Use either:

- the hosted Swagger UI, or
- the local Swagger UI after startup

Expected result:

- API documentation loads successfully
- endpoints are visible and callable

---

### 2. Authenticate

Use the login endpoint to obtain a JWT access token for protected endpoints.

Example:

```bash
curl --location 'http://localhost:3330/auth/login' \
--header 'Content-Type: application/json' \
--data-raw '{
  "username": "adm1n",
  "password": "P@ssW0r6"
}'
```

Example response:

```json
{
  "accessToken": "<jwt-token>",
  "user": {
    "id": "1",
    "username": "adm1n",
    "role": "ADMIN"
  }
}
```

In Swagger UI, click **Authorize** and provide:

```text
Bearer <jwt-token>
```

Expected result:

- valid JWT token is returned
- protected endpoints become accessible

---

### 3. Create a locker

Use the locker administration create endpoint.

Purpose:

- verify protected admin API access
- verify request validation
- verify successful locker creation

Expected result:

- locker is created successfully
- response contains the created locker details

---

### 4. Edit a locker

Use the locker administration update endpoint.

Purpose:

- verify update flow
- verify persisted state changes
- verify handled error behavior for invalid input or missing records

Expected result:

- locker is updated successfully
- response reflects the latest values

---

### 5. Store a parcel

Use the parcel storage flow.

Purpose:

- verify parcel storage behavior
- verify automatic locker assignment
- verify locker occupancy transition

Expected result:

- parcel is stored successfully
- suitable locker is assigned automatically within the station context
- locker status changes from `AVAILABLE` to `OCCUPIED`

---

### 6. Retrieve a parcel

Use the parcel retrieval flow with valid retrieval details.

Purpose:

- verify retrieval validation
- verify successful parcel collection
- verify locker release after retrieval

Expected result:

- parcel is retrieved successfully
- parcel status changes from `STORED` to `COLLECTED`
- locker status changes from `OCCUPIED` to `AVAILABLE`

---

## Expected Domain Behavior

Reviewers should observe the following domain state rules:

### Parcel status

- `STORED`
- `COLLECTED`

### Locker status

- `AVAILABLE`
- `OCCUPIED`

### Shared size values

- `SMALL`
- `MEDIUM`
- `LARGE`

---

## What Reviewers Should Observe

During testing, the system should demonstrate:

- protected endpoints require authentication where expected
- invalid payloads return handled validation errors
- business rule violations return controlled application errors
- no unhandled exceptions are exposed to the client
- locker and parcel state transitions remain consistent

---

## Suggested Endpoint Test Order

For a quick review, the following order is recommended:

1. login endpoint
2. create locker
3. edit locker
4. store parcel
5. retrieve parcel

This order verifies the most important business paths with minimal setup.

---

## Optional Postman Verification

If a Postman collection is included in the repository, reviewers may use it for repeatable manual verification.

Recommended sequence:

1. login
2. save JWT token
3. create locker
4. edit locker
5. store parcel
6. retrieve parcel

---

## Example Review Scenarios

### Scenario A: Successful authentication

- call the login endpoint with valid credentials
- verify JWT token is returned

### Scenario B: Successful locker creation

- create a locker with valid input
- verify the response contains the created locker

### Scenario C: Successful locker update

- update an existing locker
- verify updated values are returned

### Scenario D: Successful parcel storage

- store a parcel using a valid request
- verify the system assigns an available locker automatically
- verify locker status becomes occupied

### Scenario E: Successful parcel retrieval

- retrieve a stored parcel using valid retrieval details
- verify parcel becomes collected
- verify locker becomes available again

### Scenario F: Validation failure

- submit incomplete or invalid input
- verify a handled `4xx` validation response is returned

### Scenario G: Business rule failure

- submit a request that violates a domain rule
- verify a controlled application error is returned
- verify no unhandled exception is exposed

---

## Scope Note

This project is intentionally submitted as a **backend-first solution**.

Interactive testing is supported through:

- Swagger UI
- local API execution
- optional Postman-based manual testing

A full terminal-facing or admin-facing production UI is intentionally not part of the core submission scope.

---

## Quick Reviewer Path

A reviewer can validate the main system behavior in a few minutes by doing the following:

1. open the hosted Swagger UI
2. authenticate
3. create a locker
4. edit a locker
5. store a parcel
6. retrieve a parcel

This sequence covers the core functional behavior end to end.
