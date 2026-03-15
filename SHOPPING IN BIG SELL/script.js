// 1. Product Data (Simulating a Database)
const products = [
    { id: 1, name: "Wireless Headphones", price: 59.99, category: "electronics", image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRT90a6OD-ofY7g3UxX-wk9sxJ_EIecdBcXag&s" },
    { id: 2, name: "Smart Watch", price: 129.99, category: "electronics", image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRUjj9Cv1eqBcGis9G2USrZv2PW7vu836-N6A&s" },
    { id: 3, name: "Running Shoes", price: 89.99, category: "fashion", image: "https://redtape.com/cdn/shop/files/RSL1017_1.jpg?v=1756809437" },
    { id: 4, name: "Leather Jacket", price: 199.99, category: "fashion", image: "https://images-cdn.ubuy.co.in/68b01aff6799ceadfa035a22-tacvasen-men-s-bomber-jacket-lightweight.jpg" },
    { id: 5, name: "Coffee Maker", price: 49.99, category: "home", image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSf4jRJsXgpcAFZ1DujkCuWNSAleg5fFXwd8w&s" },
    { id: 6, name: "Gaming Mouse", price: 29.99, category: "electronics", image: "https://arcticfox.com/cdn/shop/files/1_f87f08be-bf1b-4065-ae81-21d7c1ad0f69.jpg?v=1699270558" },
    { id: 7, name: "Modern Lamp", price: 35.00, category: "home", image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT6pUAcRWa96hGhEh9-OlOkC99WKS7W4VuGfw&s" },
    { id: 8, name: "Backpack", price: 45.50, category: "fashion", image: "https://m.media-amazon.com/images/I/81rDE6gGxnL._AC_UY1100_FMwebp_.jpg" },
    { id: 9, name: "4K Monitor", price: 299.99, category: "electronics", image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTiPkK3EZHaXrWzhF3501dWjokFBXU8h6ELLw&s" },
    { id: 10, name: "Sunglasses", price: 15.00, category: "fashion", image: "https://www.rkumar.in/cdn/shop/files/0OO9430__943001__P21__shad__qt.jpg?v=1757185672" },
    { id: 11, name: "Sofa Cushion", price: 22.99, category: "home", image: "https://www.urbanspacestore.in/cdn/shop/products/bohoorangecushion3front.jpg?v=1757569571" },
    { id: 12, name: "Bluetooth Speaker", price: 40.00, category: "electronics", image: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT-1UYtybdF_4ig8RTfB9Ujbkb_ypcQh2kNkA&s" },
];

let cart = [];

// 2. Initialize the Page
document.addEventListener('DOMContentLoaded', () => {
    displayProducts('all');
});

// 3. Display Products Function
function displayProducts(category) {
    const container = document.getElementById('product-container');
    container.innerHTML = ''; // Clear existing content

    const filteredProducts = category === 'all' 
        ? products 
        : products.filter(p => p.category === category);

    filteredProducts.forEach(product => {
        const productCard = document.createElement('div');
        productCard.classList.add('product-card');

        productCard.innerHTML = `
            <img src="${product.image}" alt="${product.name}">
            <div class="product-info">
                <h4>${product.name}</h4>
                <p class="price">$${product.price.toFixed(2)}</p>
                <button class="add-btn" onclick="addToCart(${product.id})">Add to Cart</button>
            </div>
        `;

        container.appendChild(productCard);
    });
}

// 4. Filter Function
function filterProducts(category) {
    displayProducts(category);
}

// 5. Add to Cart Logic
function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    const cartItem = cart.find(item => item.id === productId);

    if (cartItem) {
        cartItem.quantity += 1;
    } else {
        cart.push({ ...product, quantity: 1 });
    }

    updateCartUI();
    toggleCart(true); // Open cart when item added
}

// 6. Remove from Cart
function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    updateCartUI();
}

// 7. Update Cart UI (Count, Items, Total)
function updateCartUI() {
    const cartItemsContainer = document.getElementById('cart-items');
    const cartCount = document.getElementById('cart-count');
    const cartTotal = document.getElementById('cart-total');

    cartItemsContainer.innerHTML = '';
    
    let total = 0;
    let count = 0;

    cart.forEach(item => {
        total += item.price * item.quantity;
        count += item.quantity;

        const itemElement = document.createElement('div');
        itemElement.classList.add('cart-item');
        itemElement.innerHTML = `
            <div style="display:flex; align-items:center;">
                <img src="${item.image}" alt="${item.name}">
                <div>
                    <h4>${item.name}</h4>
                    <p>$${item.price} x ${item.quantity}</p>
                </div>
            </div>
            <i class="fas fa-trash remove-btn" onclick="removeFromCart(${item.id})"></i>
        `;
        cartItemsContainer.appendChild(itemElement);
    });

    cartCount.innerText = count;
    cartTotal.innerText = total.toFixed(2);

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p>Your cart is empty.</p>';
    }
}

// 8. Toggle Cart Sidebar
function toggleCart(forceOpen = false) {
    const sidebar = document.getElementById('cart-sidebar');
    const overlay = document.getElementById('cart-overlay');
    
    if (forceOpen) {
        sidebar.classList.add('active');
        overlay.classList.add('active');
    } else {
        sidebar.classList.toggle('active');
        overlay.classList.toggle('active');
    }
}

// 9. Checkout Simulation
function checkout() {
    if (cart.length === 0) {
        alert("Your cart is empty!");
        return;
    }
    alert("Thank you for your purchase! Total: $" + document.getElementById('cart-total').innerText);
    cart = [];
    updateCartUI();
    toggleCart();
}