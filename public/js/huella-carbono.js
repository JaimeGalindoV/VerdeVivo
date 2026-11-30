(function () {
  const form = document.getElementById('carbon-form');
  const thresholdKg = 166.7;
  const fixedAppliances = {
    refrigerator: 13416.67,
    dishwasher: 5000,
    microwave: 697.92,
    washer: 5166.67,
    oven: 697.92,
    vacuum: 697.92
  };

  function amount(id) {
    const value = Number(document.getElementById(id).value);
    return Number.isFinite(value) && value > 0 ? value : 0;
  }

  function vehicleEmissions() {
    const type = document.getElementById('vehicle-type').value;
    if (type === 'electric' || type === 'na') return 0;

    const fuel = document.getElementById('fuel-type').value;
    const factor = { gasoline: 23, diesel: 26.1, na: 24.7 }[fuel];
    const hybridMultiplier = type === 'hybrid' ? 0.66 : 1;
    return amount('car-km') * factor * hybridMultiplier;
  }

  function applianceEmissions() {
    const fixed = Object.entries(fixedAppliances).reduce((sum, [id, factor]) => {
      return sum + (document.getElementById(id).checked ? factor : 0);
    }, 0);

    return fixed
      + amount('ac-hours') * 0.0120813
      + amount('gaming-devices') * 679.92
      + amount('phones') * 7083.34
      + amount('televisions') * 5875
      + amount('tablets') * 7083.34
      + amount('computer-hours') * 143;
  }

  function updateFuelAvailability() {
    const vehicleType = document.getElementById('vehicle-type').value;
    const fuelSelect = document.getElementById('fuel-type');
    const isFuelUsed = vehicleType !== 'electric' && vehicleType !== 'na';
    fuelSelect.disabled = !isFuelUsed;
    document.getElementById('fuel-hint').textContent = isFuelUsed
      ? 'Si no conoces el combustible, selecciona N/A.'
      : 'Para un vehículo eléctrico o N/A no se calcula emisión de auto.';
  }

  function formatNumber(value, maximumFractionDigits) {
    return new Intl.NumberFormat('es-MX', { maximumFractionDigits }).format(value);
  }

  function updateResult() {
    updateFuelAvailability();

    const categories = {
      plane: amount('plane-hours') * 100000,
      bus: amount('bus-km') * 520,
      car: vehicleEmissions(),
      train: amount('train-km') * 56,
      food: amount('potato') * 18.15
        + amount('milk') * 3200
        + amount('fish') * 600
        + amount('chicken') * 1050
        + amount('pork') * 5878.5
        + amount('beef') * 8850,
      appliance: applianceEmissions(),
      light: amount('led-bulbs') * 516.6
        + amount('efficient-bulbs') * 1250
        + amount('incandescent-bulbs') * 5166
    };

    const totalGrams = Object.values(categories).reduce((total, category) => total + category, 0);
    const totalKg = totalGrams * 0.001;
    const thresholdGrams = thresholdKg * 1000;
    const isOver = totalGrams > thresholdGrams;

    Object.entries(categories).forEach(([category, value]) => {
      document.getElementById(`${category}-total`).textContent = `${formatNumber(value, 2)} g`;
    });

    document.getElementById('total-grams').textContent = `${formatNumber(totalGrams, 2)} g`;
    document.getElementById('total-kg').innerHTML = `${formatNumber(totalKg, 2)} <span>kg CO₂</span>`;
    document.getElementById('converted-kg').textContent = `${formatNumber(totalKg, 2)} kg`;

    const status = document.getElementById('result-status');
    const thresholdMessage = document.getElementById('threshold-message');
    const comparison = document.getElementById('comparison-step');
    status.classList.toggle('is-over', isOver);
    thresholdMessage.classList.toggle('is-over', isOver);

    if (isOver) {
      const excess = (totalGrams - thresholdGrams) * 0.001;
      status.textContent = 'Por encima de la referencia';
      thresholdMessage.textContent = `Superas la referencia de 166.7 kg en ${formatNumber(excess, 2)} kg de CO₂ este mes.`;
      comparison.textContent = `${formatNumber(excess, 2)} kg por encima`;
    } else {
      status.textContent = 'Dentro de lo sostenible';
      thresholdMessage.textContent = 'Referencia: 2,000 kg de CO₂ al año ÷ 12 ≈ 166.7 kg al mes por persona.';
      comparison.textContent = 'Dentro del límite';
    }
  }

  form.addEventListener('input', updateResult);
  form.addEventListener('change', updateResult);
  form.addEventListener('reset', function () {
    window.setTimeout(updateResult, 0);
  });
  updateResult();
})();
