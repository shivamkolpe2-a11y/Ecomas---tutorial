const menuToggle = document.getElementById('menu-toggle');
const navLinks = document.querySelector('.nav-links');

menuToggle.addEventListener('click', () => {
  navLinks.classList.toggle('active');
});

// Show/Hide solution
function showSolution(id) {
  const solution = document.getElementById(id);
  solution.classList.toggle('hidden');
}
