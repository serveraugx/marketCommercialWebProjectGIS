// Initialize the map
let map;
let layerGroups = {};
let allFeatures = [];

// Initialize map when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeMap();
    loadGeoJSONData();
    setupEventListeners();
});

// Initialize Leaflet map
function initializeMap() {
    // Create map centered on Unguja (Zanzibar)
    map = L.map('map').setView([-6.1659, 39.2026], 11);
    
    // Add OpenStreetMap base layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19
    }).addTo(map);
    
    // Initialize layer groups
    layerGroups = {
        marketplace: L.layerGroup().addTo(map),
        shops: L.layerGroup().addTo(map),
        malls: L.layerGroup().addTo(map),
        commercial: L.layerGroup().addTo(map),
        highways: L.layerGroup().addTo(map),
        boundaries: L.layerGroup().addTo(map)
    };
}

// Load all GeoJSON data
async function loadGeoJSONData() {
    const datasets = [
        { file: 'amenity_marketplace_unguja_points.geojson', layer: 'marketplace', color: 'rgba(231, 140, 60, 1)' },
        { file: 'shop_unguja_points.geojson', layer: 'shops', color: '#3498db' },
        { file: 'shop_mall_unguja_points.geojson', layer: 'malls', color: '#9b59b6' },
        { file: 'landuse_commercial_unguja_multipolygons.geojson', layer: 'commercial', color: '#f39c12' },
        { file: 'highway_unguja_lines.geojson', layer: 'highways', color: '#95a5a6' },
        { file: 'boundary_administrative_unguja_multipolygons.geojson', layer: 'boundaries', color: '#34495e' }
    ];
    
    for (const dataset of datasets) {
        try {
            const response = await fetch(`dataGeojson/${dataset.file}`);
            const geojsonData = await response.json();
            addGeoJSONLayer(geojsonData, dataset.layer, dataset.color);
        } catch (error) {
            console.error(`Error loading ${dataset.file}:`, error);
        }
    }
}

// Add GeoJSON layer to map
function addGeoJSONLayer(geojsonData, layerName, color) {
    L.geoJSON(geojsonData, {
        style: function(feature) {
            // Style for polygons and lines
            return {
                color: color,
                weight: layerName === 'boundaries' ? 2 : 3,
                opacity: layerName === 'boundaries' ? 0.6 : 0.8,
                fillColor: color,
                fillOpacity: layerName === 'commercial' ? 0.3 : 0.2,
                dashArray: layerName === 'boundaries' ? '5, 5' : null
            };
        },
        pointToLayer: function(feature, latlng) {
            // Style for points
            const markerOptions = {
                radius: layerName === 'malls' ? 8 : 6,
                fillColor: color,
                color: '#fff',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.8
            };
            return L.circleMarker(latlng, markerOptions);
        },
        onEachFeature: function(feature, layer) {
            // Store feature with layer info for search
            allFeatures.push({
                feature: feature,
                layer: layer,
                layerName: layerName,
                geometry: feature.geometry
            });
            
            // Create popup content
            const popupContent = createPopupContent(feature, layerName);
            layer.bindPopup(popupContent);
            
            // Add hover effect for points
            if (feature.geometry.type === 'Point') {
                layer.on('mouseover', function(e) {
                    this.setStyle({
                        radius: this.options.radius * 1.3,
                        fillOpacity: 1
                    });
                });
                layer.on('mouseout', function(e) {
                    this.setStyle({
                        radius: this.options.radius / 1.3,
                        fillOpacity: 0.8
                    });
                });
            }
        }
    }).addTo(layerGroups[layerName]);
}

// Create popup content for features
function createPopupContent(feature, layerName) {
    const props = feature.properties || {};
    let content = `<div class="popup-content">`;
    
    // Add title
    const name = props.name || props.NAME || props.name_en || 'Unnamed Feature';
    content += `<div class="popup-title">${name}</div>`;
    
    // Add properties table
    content += `<table>`;
    
    // Add relevant properties based on layer type
    const displayProps = getRelevantProperties(props, layerName);
    for (const [key, value] of Object.entries(displayProps)) {
        if (value && value !== 'null' && value !== '') {
            content += `<tr><td>${formatKey(key)}:</td><td>${value}</td></tr>`;
        }
    }
    
    content += `</table></div>`;
    return content;
}

// Get relevant properties for display
function getRelevantProperties(props, layerName) {
    const relevantProps = {};
    
    // Common properties
    if (props.name) relevantProps.name = props.name;
    if (props.name_en) relevantProps['name (EN)'] = props.name_en;
    
    // Layer-specific properties
    switch(layerName) {
        case 'marketplace':
            if (props.amenity) relevantProps.amenity = props.amenity;
            break;
        case 'shops':
            if (props.shop) relevantProps['shop type'] = props.shop;
            if (props.addr_street) relevantProps.address = props.addr_street;
            break;
        case 'malls':
            if (props.shop) relevantProps.type = props.shop;
            if (props.building) relevantProps.building = props.building;
            break;
        case 'commercial':
            if (props.landuse) relevantProps.landuse = props.landuse;
            break;
        case 'highways':
            if (props.highway) relevantProps.type = props.highway;
            if (props.surface) relevantProps.surface = props.surface;
            if (props.lanes) relevantProps.lanes = props.lanes;
            break;
        case 'boundaries':
            if (props.boundary) relevantProps.boundary = props.boundary;
            if (props.admin_level) relevantProps['admin level'] = props.admin_level;
            break;
    }
    
    return relevantProps;
}

// Format property key for display
function formatKey(key) {
    return key.replace(/_/g, ' ')
              .replace(/\b\w/g, l => l.toUpperCase());
}

// Setup event listeners
function setupEventListeners() {
    // Layer control checkboxes
    document.querySelectorAll('.layer-controls input[type="checkbox"]').forEach(checkbox => {
        checkbox.addEventListener('change', function() {
            const layerId = this.id.replace('layer-', '');
            if (this.checked) {
                map.addLayer(layerGroups[layerId]);
            } else {
                map.removeLayer(layerGroups[layerId]);
            }
        });
    });
    
    // Search button
    document.getElementById('search-btn').addEventListener('click', performSearch);
    
    // Clear search button
    document.getElementById('clear-search-btn').addEventListener('click', clearSearch);
    
    // Enter key in search input
    document.getElementById('search-input').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            performSearch();
        }
    });
}

// Perform search/query
function performSearch() {
    const searchType = document.getElementById('search-type').value;
    const searchTerm = document.getElementById('search-input').value.trim().toLowerCase();
    const resultsContainer = document.getElementById('search-results');
    
    if (!searchTerm) {
        resultsContainer.innerHTML = '<div class="no-results">Please enter a search term</div>';
        return;
    }
    
    // Clear previous results
    resultsContainer.innerHTML = '';
    
    // Search through all features
    const results = [];
    allFeatures.forEach(item => {
        const props = item.feature.properties || {};
        let match = false;
        
        switch(searchType) {
            case 'name':
                const name = (props.name || props.NAME || props.name_en || '').toLowerCase();
                if (name.includes(searchTerm)) {
                    match = true;
                }
                break;
            case 'shop':
                const shop = (props.shop || '').toLowerCase();
                if (shop.includes(searchTerm)) {
                    match = true;
                }
                break;
            case 'amenity':
                const amenity = (props.amenity || '').toLowerCase();
                if (amenity.includes(searchTerm)) {
                    match = true;
                }
                break;
        }
        
        if (match) {
            results.push(item);
        }
    });
    
    // Display results
    if (results.length === 0) {
        resultsContainer.innerHTML = '<div class="no-results">No results found</div>';
    } else {
        results.forEach((item, index) => {
            const props = item.feature.properties || {};
            const name = props.name || props.NAME || props.name_en || 'Unnamed';
            const type = props.shop || props.amenity || props.landuse || props.highway || item.layerName;
            
            const resultItem = document.createElement('div');
            resultItem.className = 'search-result-item';
            resultItem.innerHTML = `
                <strong>${name}</strong>
                <span>${formatKey(type)}</span>
            `;
            
            resultItem.addEventListener('click', () => zoomToFeature(item));
            resultsContainer.appendChild(resultItem);
        });
        
        resultsContainer.innerHTML += `<div style="padding: 10px; text-align: center; color: #7f8c8d; font-size: 12px;">
            Found ${results.length} result${results.length > 1 ? 's' : ''}
        </div>`;
    }
}

// Clear search results
function clearSearch() {
    document.getElementById('search-input').value = '';
    document.getElementById('search-results').innerHTML = '';
    map.closePopup();
}

// Zoom to feature on map
function zoomToFeature(item) {
    const layer = item.layer;
    const geometry = item.geometry;
    
    // Zoom to feature
    if (geometry.type === 'Point') {
        map.setView([geometry.coordinates[1], geometry.coordinates[0]], 16);
    } else if (geometry.type === 'LineString' || geometry.type === 'MultiLineString') {
        map.fitBounds(layer.getBounds(), { padding: [50, 50] });
    } else if (geometry.type === 'Polygon' || geometry.type === 'MultiPolygon') {
        map.fitBounds(layer.getBounds(), { padding: [50, 50] });
    }
    
    // Open popup
    layer.openPopup();
    
    // Highlight feature temporarily
    if (geometry.type === 'Point') {
        layer.setStyle({
            radius: layer.options.radius * 1.5,
            fillOpacity: 1
        });
        setTimeout(() => {
            layer.setStyle({
                radius: layer.options.radius,
                fillOpacity: 0.8
            });
        }, 2000);
    } else {
        const originalStyle = {
            weight: layer.options.weight,
            opacity: layer.options.opacity
        };
        layer.setStyle({
            weight: originalStyle.weight * 2,
            opacity: 1
        });
        setTimeout(() => {
            layer.setStyle(originalStyle);
        }, 2000);
    }
}

// Add scale control
L.control.scale({
    position: 'bottomleft',
    imperial: false
}).addTo(map);

// Add zoom control explicitly (already included by default, but for clarity)
map.zoomControl.setPosition('topright');
