// Simdent homepage scripts. Copyright Interactive Web Designing Pvt. Ltd.

// Fade cards and sections in as they scroll into view.
const revealItems = document.querySelectorAll(".card, .class-block, .about");

revealItems.forEach((el) => el.classList.add("reveal"));

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15 }
  );
  revealItems.forEach((el) => observer.observe(el));
} else {
  revealItems.forEach((el) => el.classList.add("visible"));
}
