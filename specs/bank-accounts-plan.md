# Bank Accounts Page Test Plan

## Application Overview

Test plan for the Bank Accounts page (/bankaccounts) of the Cypress Real World App, including list view, the Create Bank Account form (/bankaccounts/new) with validation, and soft-deletion. Starting state: authenticated as seeded user Ted P (@Heath93) via seed; the user has one pre-existing account "Waters, King and O'Reilly Bank". Observed validation messages: empty -> "Enter a bank name" / "Enter a valid bank routing number" / "Enter a valid bank account number"; bank name <5 chars -> "Must contain at least 5 characters"; routing invalid -> "Must contain a valid routing number"; account <9 digits -> "Must contain at least 9 digits"; account >12 digits -> "Must contain no more than 12 digits". Save is disabled while invalid. Deleted accounts remain in the list as "<name> (Deleted)" with no Delete button.

## Test Scenarios

### 1. Bank Accounts List

**Seed:** `tests/seed.spec.ts`

#### 1.1. Display bank accounts list

**File:** `tests/bank-accounts/list.spec.ts`

**Steps:**
  1. Using the seeded authenticated session, navigate to /bankaccounts
    - expect: Heading 'Bank Accounts' is visible
    - expect: A 'Create' link pointing to /bankaccounts/new is visible
    - expect: List contains 'Waters, King and O'Reilly Bank' with a 'Delete' button
  2. Click 'Bank Accounts' in the sidebar from the home page
    - expect: URL becomes /bankaccounts and the same list is shown

#### 1.2. Navigate to create form from Create link

**File:** `tests/bank-accounts/list.spec.ts`

**Steps:**
  1. Go to /bankaccounts and click 'Create'
    - expect: URL is /bankaccounts/new
    - expect: Heading 'Create Bank Account' with Bank Name, Routing Number, Account Number fields and a Save button

#### 1.3. Unauthenticated access redirects to sign in

**File:** `tests/bank-accounts/list.spec.ts`

**Steps:**
  1. In a fresh context without stored auth, navigate to /bankaccounts
    - expect: User is redirected to /signin and no bank account data is shown

### 2. Create Bank Account

**Seed:** `tests/seed.spec.ts`

#### 2.1. Create account with valid data

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Go to /bankaccounts/new
    - expect: Form is empty and the Save button is disabled
  2. Enter Bank Name 'Valid Bank', Routing Number '987654321', Account Number '123456789'
    - expect: No error messages; Save is enabled
  3. Click Save
    - expect: Redirect to /bankaccounts
    - expect: 'Valid Bank' appears in list with a Delete button alongside the existing account

#### 2.2. Boundary lengths accepted

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Enter bank name of exactly 5 chars, valid routing number, account number of exactly 9 digits; save
    - expect: Account created
  2. Repeat with a 12-digit account number
    - expect: Account created

#### 2.3. Required field errors after blur

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Open /bankaccounts/new, click into each of the three fields in order, then click the heading to blur
    - expect: Errors shown: 'Enter a bank name', 'Enter a valid bank routing number', 'Enter a valid bank account number'
    - expect: Fields marked invalid
    - expect: Save is disabled

#### 2.4. Bank name minimum length

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Type 'ab' in Bank Name (4 chars as boundary too)
    - expect: 'Must contain at least 5 characters' shown
    - expect: Save disabled

#### 2.5. Account number too short

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Type '12345678' (8 digits) in Account Number
    - expect: 'Must contain at least 9 digits' shown
    - expect: Save disabled

#### 2.6. Account number too long

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Type '1234567890123' (13 digits) in Account Number
    - expect: 'Must contain no more than 12 digits' shown
    - expect: Save disabled

#### 2.7. Invalid routing number

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Type '12345678' (8 digits) in Routing Number and blur
    - expect: 'Must contain a valid routing number' shown
    - expect: Save disabled
  2. Replace with non-numeric 'abcdefghi' with other fields valid
    - expect: Save remains disabled (note: error text was not displayed immediately in exploration; verify after blur)

#### 2.8. Save blocked until all fields valid

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Fill two valid fields and leave one invalid or empty
    - expect: Save stays disabled and no account is created
  2. Correct the invalid field
    - expect: Errors clear and Save becomes enabled

#### 2.9. Whitespace-only and special characters

**File:** `tests/bank-accounts/create.spec.ts`

**Steps:**
  1. Enter '     ' in Bank Name and valid other fields
    - expect: Document behavior; ideally validation error and Save disabled
  2. Enter bank name with special characters/very long string (e.g. 200 chars)
    - expect: App handles it without crashing; list renders name correctly

### 3. Delete Bank Account

**Seed:** `tests/seed.spec.ts`

#### 3.1. Delete a newly created account

**File:** `tests/bank-accounts/delete.spec.ts`

**Steps:**
  1. Create account 'Valid Bank' with valid data, return to /bankaccounts
    - expect: Account listed with Delete button
  2. Click Delete on 'Valid Bank'
    - expect: Entry shows 'Valid Bank (Deleted)'
    - expect: Delete button no longer present for that entry
    - expect: Other accounts unaffected

#### 3.2. Deleted state persists after reload

**File:** `tests/bank-accounts/delete.spec.ts`

**Steps:**
  1. Delete an account, then reload /bankaccounts
    - expect: Account still shows '(Deleted)' with no Delete button

#### 3.3. Delete only affects selected account

**File:** `tests/bank-accounts/delete.spec.ts`

**Steps:**
  1. Create two accounts, delete one
    - expect: Only that one is marked (Deleted); the other keeps its Delete button
