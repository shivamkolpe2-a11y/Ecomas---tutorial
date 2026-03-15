const form = document.getElementById('loginForm');
const message = document.getElementById('message');

form.addEventListener('submit', function(e) {
  e.preventDefault();

  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;

  if (email === "user@example.com" && password === "12345") {
    message.textContent = "✅ Login Successful!";
    message.style.color = "green";
  } else {
    message.textContent = "❌ Invalid email or password.";
    message.style.color = "red";
  }
});
