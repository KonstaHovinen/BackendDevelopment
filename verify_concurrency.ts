import axios from 'axios';
import { Client } from 'pg';

const API_URL = 'http://localhost:3000/api';

async function main() {
  console.log('--- Starting Concurrency Stress Test ---');

  // 1. Get a product with low stock
  const { data: products } = await axios.get(`${API_URL}/products`);
  const product = products.find((p: any) => p.stockQuantity > 0 && p.stockQuantity < 50);

  if (!product) {
    console.error('No suitable product found for test. Run seed script first.');
    return;
  }

  console.log(`Targeting Product: ${product.name} (ID: ${product.id})`);
  console.log(`Initial Stock: ${product.stockQuantity}`);

  // 2. Simulate 20 users trying to buy 1 item each simultaneously
  const numUsers = 20;
  console.log(`Simulating ${numUsers} concurrent purchase requests...`);

  const requests = [];
  for (let i = 0; i < numUsers; i++) {
    requests.push(
      axios.post(`${API_URL}/orders`, {
        userId: 'd74a1234-5678-90ab-cdef-1234567890ab', // Fixed Demo User ID
        items: [{ productId: product.id, quantity: 1 }]
      }).then(res => ({
        status: 'fulfilled', 
        data: res.data
      })).catch(err => ({
        status: 'rejected', 
        error: err.response?.data?.error || err.message
      }))
    );
  }

  // 3. Wait for all
  const results = await Promise.all(requests);

  // 4. Analyze results
  const successCount = results.filter(r => r.status === 'fulfilled').length;
  const failCount = results.filter(r => r.status === 'rejected').length;

  console.log('\n--- Results ---');
  console.log(`Successful Orders: ${successCount}`);
  console.log(`Failed Orders: ${failCount}`);

  if (failCount > 0) {
      const firstError = results.find(r => r.status === 'rejected');
      console.log('🔴 EXAMPLE ERROR:', JSON.stringify(firstError, null, 2));
  }

  // 5. Verify final stock
  const { data: finalProduct } = await axios.get(`${API_URL}/products/${product.id}`);
  console.log(`Final Stock: ${finalProduct.stockQuantity}`);

  const expectedStock = product.stockQuantity - successCount;
  
  if (finalProduct.stockQuantity === expectedStock && finalProduct.stockQuantity >= 0) {
    console.log('✅ TEST PASSED: Stock logic held up perfectly under load.');
  } else {
    console.log('❌ TEST FAILED: Stock mismatch or oversold!');
  }
}

main().catch(console.error);
