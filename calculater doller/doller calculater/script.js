document.getElementById("convert").addEventListener("click", async () => {
  const usdAmount = parseFloat(document.getElementById("usd").value);
  const targetCurrency = document.getElementById("currency").value;
  const resultDiv = document.getElementById("result");

  if (isNaN(usdAmount) || usdAmount <= 0) {
    resultDiv.innerHTML = "⚠️ Please enter a valid amount.";
    return;
  }

  try {
    // Fetch live exchange rates from ExchangeRate API
    const response = await fetch("https://api.exchangerate-api.com/v4/latest/USD");
    const data = await response.json();

    const rate = data.rates[targetCurrency];
    const converted = (usdAmount * rate).toFixed(2);

    resultDiv.innerHTML = `$${usdAmount} USD = ${converted} ${targetCurrency}`;
  } catch (error) {
    resultDiv.innerHTML = "❌ Error fetching exchange rate. Please check your internet.";
    console.error(error);
  }
});
