// --- Smooth Scroll Active Link Highlight ---
const sections = document.querySelectorAll("section");
const navLinks = document.querySelectorAll("nav a");

window.addEventListener("scroll", () => {
  let current = "";
  sections.forEach((section) => {
    const sectionTop = section.offsetTop - 150;
    if (pageYOffset >= sectionTop) {
      current = section.getAttribute("id");
    }
  });
  navLinks.forEach((link) => {
    link.classList.remove("active");
    if (link.getAttribute("href") === `#${current}`) {
      link.classList.add("active");
    }
  });
});

// --- Scroll Reveal ---
const scrollElements = document.querySelectorAll("[data-scroll]");
const elementInView = (el, dividend = 1.25) => {
  const elementTop = el.getBoundingClientRect().top;
  return elementTop <= (window.innerHeight || document.documentElement.clientHeight) / dividend;
};
const displayScrollElement = (element) => {
  element.classList.add("visible");
};
window.addEventListener("scroll", () => {
  scrollElements.forEach((el) => {
    if (elementInView(el)) displayScrollElement(el);
  });
});

// --- 3D Tilt Effect ---
const tilt = document.getElementById("tilt");
const shoe = document.getElementById("shoeImage");

tilt.addEventListener("mousemove", (e) => {
  const { offsetWidth: w, offsetHeight: h } = tilt;
  const { offsetX: x, offsetY: y } = e;
  const moveX = (x / w - 0.5) * 30;
  const moveY = (y / h - 0.5) * -30;
  shoe.style.transform = `rotateY(${moveX}deg) rotateX(${moveY}deg) scale(1.05)`;
});
tilt.addEventListener("mouseleave", () => {
  shoe.style.transform = "rotateY(0deg) rotateX(0deg) scale(1)";
});

// --- Product Color Changer ---
const colors = {
  red: "https://rukminim2.flixcart.com/image/480/640/xif0q/shoe/a/c/k/-original-imagtajhs6ffztda.jpeg?q=90",
  blue: "https://www.jiomart.com/images/product/original/rveel6tsrc/puma-men-s-atlas-elektro-blue-blue-wash-sports-running-shoe-product-images-rveel6tsrc-0-202210220224.jpg?im=Resize=(500,630)",
  white: "https://www.jiomart.com/images/product/original/rva65fte2k/puma-men-s-radcliff-white-nimbus-cloud-sports-running-shoe-product-images-rva65fte2k-0-202210212018.jpg?im=Resize=(1000,1000)",
  black: "https://www.jiomart.com/images/product/original/rvszqtm9c4/puma-men-s-radcliff-puma-black-sports-running-shoe-product-images-rvszqtm9c4-0-202210212017.jpg?im=Resize=(500,630)"
};

document.querySelectorAll(".color-dot").forEach(dot => {
  dot.addEventListener("click", () => {
    const color = dot.getAttribute("data-color");
    shoe.src = colors[color];
    document.documentElement.style.setProperty("--accent", color);
  });
});

// --- Button Click ---
document.getElementById("buyBtn").addEventListener("click", () => {
  alert("Redirecting to Puma Store...");
  window.open("https://us.puma.com", "_blank");
});
