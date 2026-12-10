(() => {
  const data = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Hybrid Stack",
    url: "https://hybridstack.dpdns.org/",
    description: "Product engineering studio for web apps, PWAs and desktop tools.",
    email: "hello@hybridstack.dpdns.org",
    founder: { "@type": "Person", name: "Tariq Mahmood" },
    sameAs: [
      "https://github.com/HybridStack",
      "https://x.com/hybrid_stack",
      "https://www.linkedin.com/in/chtariq"
    ]
  };
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
})();
