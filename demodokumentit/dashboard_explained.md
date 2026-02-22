1. Make sure Docker is installed and running on your machine.

2. Open a terminal in the project root folder.

3. Run `docker ps` to confirm Docker is running.

4. If the database is not running, start it with:
   `docker-compose up -d`

5. Start the development server with:
   `npm run dev`

6. Open your browser and go to:
   `http://localhost:3000/dashboard`

7. Use the dashboard to:

   * Create orders.
   * Run a concurrency test with 20 simultaneous orders.
   * Add new products.
   * Reset the database.
   * Run predefined SQL queries (view products, recent orders, low stock, stats).
   * Execute custom SQL commands (SELECT, INSERT, UPDATE, DELETE).
   * Monitor live inventory updates every 2 seconds.
