// DOM Elements
const stateSelect = document.getElementById('state');
const regionSelect = document.getElementById('region');
const cropSelect = document.getElementById('crop');
const varietySelect = document.getElementById('variety');
const quantityInput = document.getElementById('quantity');
const unitSelect = document.getElementById('unit');
const priceForm = document.getElementById('price-check-form');
const resultsContainer = document.getElementById('price-results');
const selectionDetails = document.getElementById('selection-details');
const resGovPrice = document.getElementById('res-gov-price');
const resPrivPrice = document.getElementById('res-priv-price');
const resHighPrice = document.getElementById('res-high-price');
const resLowPrice = document.getElementById('res-low-price');
const newSearchBtn = document.getElementById('reset-search');
const langSwitcher = document.getElementById('language-switcher');
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileMenu = document.getElementById('mobile-menu');

let priceChartInstance = null;

// Mock Data
const dataDB = {
    maharashtra: {
        regions: ["Pune", "Nashik", "Nagpur", "Aurangabad"],
        crops: {
            wheat: { varieties: ["Lok 1", "Sihore"], basePrice: 2800 },
            cotton: { varieties: ["BT Cotton", "Desi"], basePrice: 7500 },
            sugarcane: { varieties: ["Co 86032", "CoM 0265"], basePrice: 3000 },
            jowar: { varieties: ["Maldandi", "Hybrid"], basePrice: 3200 }
        }
    },
    punjab: {
        regions: ["Ludhiana", "Amritsar", "Jalandhar"],
        crops: {
            wheat: { varieties: ["PBW 343", "HD 2967"], basePrice: 2600 },
            rice: { varieties: ["Basmati", "PR 126"], basePrice: 3500 },
            maize: { varieties: ["PMH 1", "Pioneer"], basePrice: 2200 }
        }
    },
    karnataka: {
        regions: ["Hubli", "Bengaluru", "Mysore", "Belagavi"],
        crops: {
            maize: { varieties: ["Ganga 5", "Deccan 103"], basePrice: 2300 },
            pulses: { varieties: ["Tur", "Moong"], basePrice: 6500 },
            cotton: { varieties: ["MCU 5", "DCH 32"], basePrice: 7200 }
        }
    }
};

// Event Listeners for Dynamic Dropdowns
stateSelect.addEventListener('change', function() {
    const state = this.value;
    
    // Reset subsequent selects
    resetSelect(regionSelect, '-- Select Region --');
    resetSelect(cropSelect, '-- Select Crop --');
    resetSelect(varietySelect, '-- Select Variety --');
    
    if (state && dataDB[state]) {
        // Populate Regions
        populateSelect(regionSelect, dataDB[state].regions);
        regionSelect.disabled = false;
        
        // Populate Crops
        const crops = Object.keys(dataDB[state].crops);
        populateSelect(cropSelect, crops, true);
        cropSelect.disabled = false;
    } else {
        regionSelect.disabled = true;
        cropSelect.disabled = true;
        varietySelect.disabled = true;
    }
});

cropSelect.addEventListener('change', function() {
    const state = stateSelect.value;
    const crop = this.value;
    
    resetSelect(varietySelect, '-- Select Variety --');
    
    if (state && crop && dataDB[state].crops[crop]) {
        populateSelect(varietySelect, dataDB[state].crops[crop].varieties);
        varietySelect.disabled = false;
    } else {
        varietySelect.disabled = true;
    }
});

// Helper Functions
function resetSelect(selectEl, defaultText) {
    selectEl.innerHTML = `<option value="">${defaultText}</option>`;
}

function populateSelect(selectEl, optionsArray, capitalize = false) {
    optionsArray.forEach(opt => {
        const option = document.createElement('option');
        option.value = opt.toLowerCase();
        option.textContent = capitalize ? capitalizeFirstLetter(opt) : opt;
        selectEl.appendChild(option);
    });
}

function capitalizeFirstLetter(string) {
    return string.charAt(0).toUpperCase() + string.slice(1);
}

// Global crop selector utility for image cliks
window.selectCropFromGallery = function(cropName) {
    // Scroll to section
    document.getElementById('check-prices').scrollIntoView();
    
    // Just simple toast logic ideally, but here we can't prefill without state.
    // If state is selected, try to auto-select crop
    const state = stateSelect.value;
    if (state && dataDB[state].crops[cropName]) {
        cropSelect.value = cropName;
        cropSelect.dispatchEvent(new Event('change'));
    } else {
        alert(`Please select a State first to check prices for ${capitalizeFirstLetter(cropName)}.`);
    }
};

// Form Submission & Price Calculation
priceForm.addEventListener('submit', function(e) {
    e.preventDefault();
    
    const state = stateSelect.value;
    const region = regionSelect.options[regionSelect.selectedIndex].text;
    const crop = cropSelect.value;
    const variety = varietySelect.options[varietySelect.selectedIndex].text;
    const qty = parseFloat(quantityInput.value);
    const unit = unitSelect.value;
    
    // Multiplier based on unit (Base prices are per quintal in our mock)
    let qtyMultiplier = 1; 
    if (unit === 'kg') qtyMultiplier = 0.01;
    if (unit === 'ton') qtyMultiplier = 10;
    
    const basePrice = dataDB[state].crops[crop].basePrice;
    const finalBasePrice = basePrice * qty * qtyMultiplier;
    
    // Generate Mock Prices based on Final Base Price
    const govPrice = finalBasePrice * 1.05; // Govt gives slightly above market avg as MSP
    const privPrice = finalBasePrice * (1 + (Math.random() * 0.1 - 0.02)); // +- some range
    const highPrice = Math.max(govPrice, privPrice) * 1.08;
    const lowPrice = Math.min(govPrice, privPrice) * 0.92;
    
    // Update DOM
    selectionDetails.innerHTML = `
        <li><strong>Crop:</strong> ${capitalizeFirstLetter(crop)}</li>
        <li><strong>Variety:</strong> ${variety}</li>
        <li><strong>Location:</strong> ${region}, ${capitalizeFirstLetter(state)}</li>
        <li><strong>Quantity:</strong> ${qty} ${capitalizeFirstLetter(unit)}</li>
    `;
    
    resGovPrice.textContent = `₹${govPrice.toLocaleString('en-IN', {maximumFractionDigits: 0})}`;
    resPrivPrice.textContent = `₹${privPrice.toLocaleString('en-IN', {maximumFractionDigits: 0})}`;
    resHighPrice.textContent = `₹${highPrice.toLocaleString('en-IN', {maximumFractionDigits: 0})}`;
    resLowPrice.textContent = `₹${lowPrice.toLocaleString('en-IN', {maximumFractionDigits: 0})}`;
    
    resultsContainer.classList.remove('hidden');
    resultsContainer.scrollIntoView({ behavior: 'smooth' });
    
    renderChart(govPrice, privPrice, highPrice, lowPrice);
});

// Render Chart using Chart.js
function renderChart(gov, priv, high, low) {
    const ctx = document.getElementById('priceChart').getContext('2d');
    
    if (priceChartInstance) {
        priceChartInstance.destroy();
    }
    
    priceChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Govt Shop', 'Private Shop', 'Highest Available', 'Lowest Available'],
            datasets: [{
                label: 'Price in ₹',
                data: [gov, priv, high, low],
                backgroundColor: [
                    '#27ae60', // dark green
                    '#d35400', // earth brown
                    '#f1c40f', // yellow
                    '#e74c3c'  // red
                ],
                borderRadius: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                title: {
                    display: true,
                    text: 'Price Comparison visually',
                    font: { size: 16 }
                }
            },
            scales: {
                y: { beginAtZero: false } // Auto scale is better for high prices
            }
        }
    });
}

// Reset Search
newSearchBtn.addEventListener('click', () => {
    priceForm.reset();
    resetSelect(regionSelect, '-- Select Region --');
    resetSelect(cropSelect, '-- Select Crop --');
    resetSelect(varietySelect, '-- Select Variety --');
    regionSelect.disabled = true;
    cropSelect.disabled = true;
    varietySelect.disabled = true;
    
    resultsContainer.classList.add('hidden');
    priceForm.scrollIntoView({ behavior: 'smooth' });
});

// Marketplace Tabs
document.getElementById('tab-gov').addEventListener('click', function() {
    this.classList.add('active');
    document.getElementById('tab-private').classList.remove('active');
    document.getElementById('gov-shops-content').classList.remove('hidden');
    document.getElementById('private-shops-content').classList.add('hidden');
});

document.getElementById('tab-private').addEventListener('click', function() {
    this.classList.add('active');
    document.getElementById('tab-gov').classList.remove('active');
    document.getElementById('private-shops-content').classList.remove('hidden');
    document.getElementById('gov-shops-content').classList.add('hidden');
});

// Mobile Menu Toggle
mobileMenuBtn.addEventListener('click', () => {
    mobileMenu.classList.toggle('hidden');
});

// Mock Language Translation Dictionary
const dictionary = {
    en: {
        tagline: "Empowering Farmers with Real-Time Market Prices"
    },
    hi: {
        tagline: "किसानों को वास्तविक समय बाजार मूल्य के साथ सशक्त बनाना"
    },
    pa: {
        tagline: "ਕਿਸਾਨਾਂ ਨੂੰ ਅਸਲ ਸਮੇਂ ਦੀਆਂ ਬਜ਼ਾਰ ਕੀਮਤਾਂ ਨਾਲ ਸਮਰੱਥ ਬਣਾਉਣਾ"
    }
};

langSwitcher.addEventListener('change', function() {
    const lang = this.value;
    if (dictionary[lang]) {
        document.getElementById('hero-tagline').textContent = dictionary[lang].tagline;
        // In a real app, you would iterate over all translatable elements here.
    } else {
        document.getElementById('hero-tagline').textContent = dictionary['en'].tagline;
        console.log("Language translation not loaded for: " + lang);
    }
});
