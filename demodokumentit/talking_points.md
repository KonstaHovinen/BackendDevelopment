Talking Points

This project demonstrates backend development concepts. 

I understand the underlying database mechanics that make backend systems reliable and scalable. 

The concurrency test proves that my implementation can handle real-world load safely.


Goal: Demonstrate advanced backend development skills through a production-grade E-commerce API

Problem Selection

Inventory management system because:

Every e-commerce platform needs this
Handles real-world problems

Database transaction management
Raw SQL proficiency
Modern TypeScript/Node.js practices

Tech Stack 

Language: TypeScript

Standard for backend development
Prevents runtime errors
Autocomplete and refactoring

Framework: Fastify

Faster than Express
Built-in schema validation
Excellent TypeScript support

PostgreSQL + Docker

Industry-leading relational database with transaction support
Ensures consistent environment across machines
Easy to set up

Raw SQL reason:

Full control over transaction logic

Design:

Clean endpoint structure
Proper HTTP status codes
JSON request/response format

Four interconnected tables:

User: Customer accounts
Inventory: Items with stock quantity and version fields
Order: Purchase records
OrderItem: Line items (many-to-many relationship)

Transaction Safety 

Prevents race conditions

```sql
BEGIN;
SELECT * FROM Product WHERE id = $1 FOR UPDATE; 
COMMIT; 
```

What this demonstrates:

Database Transactions

Atomicity: All or nothing logic
Consistency: Data integrity maintained
Isolation: Concurrent transactions don't interfere
Durability: Committed data is permanent

Concurrency Control

Without proper locking, two users can buy the last item simultaneously:

User A: Check stock → 1 left ✓
User B: Check stock → 1 left ✓
User A: Purchase → Stock: 0
User B: Purchase → Stock: -1 ❌ OVERSOLD!


Solution: Pessimistic locking with `FOR UPDATE`

Locks the product row during the transaction
Other transactions wait until the lock is released

Code Organization

Routes, plugins, scripts in separate files
Database connection pool shared across routes

Error Handling

Try-catch blocks with transaction rollback
Proper error logging
User-friendly error messages

Input Validation

Zod schema validation
UUID validation for IDs
Quantity and stock checks

Show The Code

Open src/routes/order.routes.ts and point to:

Line 20: `BEGIN` - Start transaction
Line 31: `FOR UPDATE` - Lock the row
Line 40-41: Stock check
Line 76: `COMMIT` - Save changes
Line 88: `ROLLBACK` - Undo on error

Questions 

Why not use an ORM like Prisma?
A: For this demo, raw SQL gives me precise control over transactions and shows deeper database knowledge. In production, I'd evaluate based on team preference and performance needs.

What about authentication?
A: Demo ID for presentation, JWD authentication for proper implementation

Key Takeaways

I understand backend fundamentals: Transactions, locking, ACID principles
I can solve real-world problems: Concurrency control isn't just theory
I write production-quality code: Error handling, validation, proper architecture
I can explain my decisions: Each tech choice has a clear reason.




