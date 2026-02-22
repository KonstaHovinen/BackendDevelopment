const axios = require('axios');

async function test() {
  try {
    // First, get actual products
    const { data: products } = await axios.get('http://localhost:3000/api/products');
    console.log('Available products:', products.map(p => ({ id: p.id, name: p.name, stock: p.stockQuantity })));
    
    if (products.length === 0) {
      console.log('No products found! Run: npx ts-node src/scripts/seed.ts');
      return;
    }

    // Try to create an order with the first product
    const product = products[0];
    const response = await axios.post('http://localhost:3000/api/orders', {
      userId: 'd74a1234-5678-90ab-cdef-1234567890ab',
      items: [
        { productId: product.id, quantity: 1 }
      ]
    });
    console.log('\n✅ ORDER CREATED SUCCESSFULLY:', response.data);
  } catch (error) {
    console.log('\n❌ ERROR:', error.response?.data || error.message);
  }
}

test();
