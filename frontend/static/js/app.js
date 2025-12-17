const API_BASE_URL = window.location.origin.replace(':6767', ':7878');

// DOM Elements
const configForm = {
    lmStudioUrl: document.getElementById('lmStudioUrl'),
    modelName: document.getElementById('modelName'),
    temperature: document.getElementById('temperature'),
    maxTokens: document.getElementById('maxTokens'),
    timeout: document.getElementById('timeout'),
    saveBtn: document.getElementById('saveConfigBtn'),
    testBtn: document.getElementById('testConnectionBtn'),
    fetchModelsBtn: document.getElementById('fetchModelsBtn'),
    fetchModelsText: document.getElementById('fetchModelsText'),
    fetchModelsSpinner: document.getElementById('fetchModelsSpinner'),
    modelsListContainer: document.getElementById('modelsListContainer'),
    modelsList: document.getElementById('modelsList'),
    status: document.getElementById('configStatus')
};

const analysisForm = {
    form: document.getElementById('analysisForm'),
    vulnerabilityName: document.getElementById('vulnerabilityName'),
    attackRequest: document.getElementById('attackRequest'),
    serverResponse: document.getElementById('serverResponse'),
    analyzeBtn: document.getElementById('analyzeBtn'),
    btnText: document.querySelector('.btn-text'),
    spinner: document.querySelector('.spinner')
};

const resultsSection = {
    section: document.getElementById('resultsSection'),
    container: document.getElementById('results'),
    clearBtn: document.getElementById('clearResultsBtn')
};

const promptSection = {
    section: document.getElementById('promptSection'),
    content: document.getElementById('promptContent'),
    toggleBtn: document.getElementById('togglePromptBtn'),
    toggleIcon: document.getElementById('togglePromptIcon'),
    systemPrompt: document.getElementById('systemPrompt'),
    userPrompt: document.getElementById('userPrompt'),
    fullPayload: document.getElementById('fullPayload')
};

// Tab Management
function initTabs() {
    const tabButtons = document.querySelectorAll('.tab-btn');
    const tabPanes = document.querySelectorAll('.tab-pane');
    
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const targetTab = button.getAttribute('data-tab');
            
            // Remove active class from all buttons and panes
            tabButtons.forEach(btn => btn.classList.remove('active'));
            tabPanes.forEach(pane => pane.classList.remove('active'));
            
            // Add active class to clicked button and corresponding pane
            button.classList.add('active');
            document.getElementById(`tab-${targetTab}`).classList.add('active');
        });
    });
}

// Prompt Toggle
function initPromptToggle() {
    promptSection.toggleBtn.addEventListener('click', () => {
        const isHidden = promptSection.content.style.display === 'none';
        
        if (isHidden) {
            promptSection.content.style.display = 'block';
            promptSection.toggleBtn.innerHTML = '<span id="togglePromptIcon" class="rotated">▼</span> Hide Prompts';
        } else {
            promptSection.content.style.display = 'none';
            promptSection.toggleBtn.innerHTML = '<span id="togglePromptIcon">▼</span> Show Prompts';
        }
    });
}

// Copy to Clipboard
function copyToClipboard(elementId) {
    const element = document.getElementById(elementId);
    const text = element.textContent;
    
    navigator.clipboard.writeText(text).then(() => {
        // Find the copy button
        const button = element.nextElementSibling;
        const originalText = button.innerHTML;
        
        button.classList.add('copied');
        button.innerHTML = '✓ Copied!';
        
        setTimeout(() => {
            button.classList.remove('copied');
            button.innerHTML = originalText;
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy:', err);
        alert('Failed to copy to clipboard');
    });
}

// Make copyToClipboard available globally
window.copyToClipboard = copyToClipboard;

// Utility Functions
function showStatus(element, message, type) {
    element.textContent = message;
    element.className = `status-message show ${type}`;
    setTimeout(() => {
        element.className = 'status-message';
    }, 5000);
}

function setLoading(isLoading) {
    if (isLoading) {
        analysisForm.analyzeBtn.disabled = true;
        analysisForm.btnText.textContent = 'Analyzing...';
        analysisForm.spinner.style.display = 'inline-block';
    } else {
        analysisForm.analyzeBtn.disabled = false;
        analysisForm.btnText.textContent = '🚀 Analyze Vulnerability';
        analysisForm.spinner.style.display = 'none';
    }
}

function switchToTab(tabName) {
    const tabBtn = document.querySelector(`.tab-btn[data-tab="${tabName}"]`);
    if (tabBtn) {
        tabBtn.click();
    }
}

// API Functions
async function saveConfiguration() {
    const config = {
        lm_studio_url: configForm.lmStudioUrl.value,
        model_name: configForm.modelName.value,
        temperature: parseFloat(configForm.temperature.value),
        max_tokens: parseInt(configForm.maxTokens.value),
        timeout: parseInt(configForm.timeout.value)
    };

    try {
        const response = await fetch(`${API_BASE_URL}/api/config`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(config)
        });

        const data = await response.json();
        
        if (response.ok) {
            showStatus(configForm.status, '✓ Configuration saved successfully! You can now switch to the Analysis tab.', 'success');
        } else {
            showStatus(configForm.status, `✗ Error: ${data.detail}`, 'error');
        }
    } catch (error) {
        showStatus(configForm.status, `✗ Connection error: ${error.message}`, 'error');
    }
}

async function testConnection() {
    configForm.testBtn.disabled = true;
    configForm.testBtn.textContent = 'Testing...';

    try {
        const response = await fetch(`${API_BASE_URL}/api/test-connection`, {
            method: 'POST'
        });

        const data = await response.json();
        
        if (data.success) {
            showStatus(configForm.status, '✓ Successfully connected to LM Studio!', 'success');
        } else {
            showStatus(configForm.status, `✗ Connection failed: ${data.message}`, 'error');
        }
    } catch (error) {
        showStatus(configForm.status, `✗ Connection error: ${error.message}`, 'error');
    } finally {
        configForm.testBtn.disabled = false;
        configForm.testBtn.textContent = '🔌 Test Connection';
    }
}

async function fetchAvailableModels() {
    configForm.fetchModelsBtn.disabled = true;
    configForm.fetchModelsText.textContent = 'Fetching...';
    configForm.fetchModelsSpinner.style.display = 'inline-block';

    try {
        const response = await fetch(`${API_BASE_URL}/api/models`);
        const data = await response.json();
        
        if (data.error) {
            configForm.modelsList.innerHTML = `
                <div class="models-error">
                    <strong>Error:</strong> ${data.error}
                    ${data.detail ? `<br><small>${data.detail}</small>` : ''}
                </div>
            `;
            configForm.modelsListContainer.style.display = 'block';
        } else if (data.data && data.data.length > 0) {
            displayModels(data.data);
            configForm.modelsListContainer.style.display = 'block';
            showStatus(configForm.status, `✓ Found ${data.data.length} model(s)`, 'success');
        } else {
            configForm.modelsList.innerHTML = `
                <div class="no-models">
                    📭 No models found. Please load a model in LM Studio.
                </div>
            `;
            configForm.modelsListContainer.style.display = 'block';
        }
    } catch (error) {
        configForm.modelsList.innerHTML = `
            <div class="models-error">
                <strong>Connection Error:</strong> ${error.message}
            </div>
        `;
        configForm.modelsListContainer.style.display = 'block';
    } finally {
        configForm.fetchModelsBtn.disabled = false;
        configForm.fetchModelsText.textContent = 'Fetch Available Models';
        configForm.fetchModelsSpinner.style.display = 'none';
    }
}

function displayModels(models) {
    const html = models.map(model => `
        <div class="model-item" onclick="selectModel('${escapeHtml(model.id)}', event)">
            <div class="model-info">
                <div class="model-id">${escapeHtml(model.id)}</div>
                ${model.owned_by ? `<div class="model-owner">Owner: ${escapeHtml(model.owned_by)}</div>` : ''}
            </div>
            <button class="model-select-btn" onclick="selectModel('${escapeHtml(model.id)}', event); event.stopPropagation();">
                Use This Model
            </button>
        </div>
    `).join('');
    
    configForm.modelsList.innerHTML = html;
}

function selectModel(modelId, event) {
    if (event) {
        event.stopPropagation();
    }
    
    configForm.modelName.value = modelId;
    
    // Highlight selected model
    document.querySelectorAll('.model-item').forEach(item => {
        item.classList.remove('selected');
    });
    
    if (event && event.currentTarget) {
        event.currentTarget.classList.add('selected');
    }
    
    showStatus(configForm.status, `✓ Model "${modelId}" selected. Click "Save Configuration" to apply.`, 'success');
}

async function analyzeVulnerability(e) {
    e.preventDefault();
    setLoading(true);
    resultsSection.section.style.display = 'none';
    promptSection.section.style.display = 'none';

    const requestData = {
        vulnerability_name: analysisForm.vulnerabilityName.value,
        attack_request: analysisForm.attackRequest.value,
        server_response: analysisForm.serverResponse.value
    };

    try {
        const response = await fetch(`${API_BASE_URL}/api/analyze`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestData)
        });

        const data = await response.json();
        
        // Display prompts if available
        if (data.prompts) {
            displayPrompts(data.prompts);
        }
        
        if (data.success && !data.result.error) {
            displayResults(data.result);
            resultsSection.section.style.display = 'block';
            resultsSection.section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
            const errorMsg = data.result.error || data.message;
            const suggestion = data.result.suggestion || '';
            
            // Show error in a result box
            resultsSection.container.innerHTML = `
                <div class="models-error" style="margin: 0;">
                    <h3 style="margin-bottom: 0.5rem; color: #991b1b;">❌ Analysis Failed</h3>
                    <p style="margin-bottom: 0.5rem;"><strong>Error:</strong> ${errorMsg}</p>
                    ${suggestion ? `<p><strong>Suggestion:</strong> ${suggestion}</p>` : ''}
                    ${errorMsg.includes('400') || errorMsg.includes('model') ? `
                        <p style="margin-top: 1rem;">
                            <button onclick="switchToTab('config')" class="btn btn-primary btn-sm">
                                ⚙️ Go to Configuration
                            </button>
                        </p>
                    ` : ''}
                </div>
            `;
            resultsSection.section.style.display = 'block';
            resultsSection.section.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    } catch (error) {
        resultsSection.container.innerHTML = `
            <div class="models-error" style="margin: 0;">
                <h3 style="margin-bottom: 0.5rem; color: #991b1b;">❌ Request Failed</h3>
                <p><strong>Error:</strong> ${error.message}</p>
                <p style="margin-top: 1rem;">
                    <button onclick="switchToTab('config')" class="btn btn-primary btn-sm">
                        ⚙️ Check Configuration
                    </button>
                </p>
            </div>
        `;
        resultsSection.section.style.display = 'block';
    } finally {
        setLoading(false);
    }
}

function displayPrompts(prompts) {
    // Display system prompt
    promptSection.systemPrompt.textContent = prompts.system_prompt || 'N/A';
    
    // Display user prompt
    promptSection.userPrompt.textContent = prompts.user_prompt || 'N/A';
    
    // Display full payload (pretty print JSON)
    if (prompts.full_payload) {
        promptSection.fullPayload.textContent = JSON.stringify(prompts.full_payload, null, 2);
    } else {
        promptSection.fullPayload.textContent = 'N/A';
    }
    
    // Show the prompt section
    promptSection.section.style.display = 'block';
    
    // Collapse it by default
    promptSection.content.style.display = 'none';
    promptSection.toggleBtn.innerHTML = '<span id="togglePromptIcon">▼</span> Show Prompts';
}

function clearResults() {
    resultsSection.section.style.display = 'none';
    resultsSection.container.innerHTML = '';
    promptSection.section.style.display = 'none';
}

function displayResults(result) {
    const html = `
        <div class="result-grid">
            <div class="result-item">
                <h3>Classification</h3>
                <div class="value">
                    <span class="classification-badge badge-${result.classification}">
                        ${result.classification.replace(/_/g, ' ')}
                    </span>
                </div>
            </div>
            
            <div class="result-item">
                <h3>Confidence Score</h3>
                <div class="confidence-bar">
                    <div class="confidence-fill" style="width: ${result.confidence}%">
                        ${result.confidence}%
                    </div>
                </div>
            </div>
            
            <div class="result-item">
                <h3>CWE</h3>
                <div class="value">${result.cwe || 'N/A'}</div>
            </div>
            
            <div class="result-item">
                <h3>Exploitability</h3>
                <div class="value">${result.exploitability_estimate}</div>
            </div>
        </div>
        
        <div class="result-item" style="margin-bottom: 1rem;">
            <h3>Explanation</h3>
            <p style="line-height: 1.6; margin-top: 0.5rem;">${escapeHtml(result.explanation)}</p>
        </div>
        
        <div class="result-item" style="margin-bottom: 1rem;">
            <h3>Remediation</h3>
            <p style="line-height: 1.6; margin-top: 0.5rem;">${escapeHtml(result.remediation)}</p>
        </div>
        
        ${result.matched_indicators && result.matched_indicators.length > 0 ? `
        <div class="result-item" style="margin-bottom: 1rem;">
            <h3>Matched Indicators</h3>
            <ul class="indicators-list">
                ${result.matched_indicators.map(ind => `<li>${escapeHtml(ind)}</li>`).join('')}
            </ul>
        </div>
        ` : ''}
        
        ${result.evidence ? `
        <div class="result-item">
            <h3>Evidence</h3>
            ${result.evidence.request_snippet ? `
                <h4 style="margin-top: 1rem; margin-bottom: 0.5rem;">Request Snippet:</h4>
                <div class="evidence-box">${escapeHtml(result.evidence.request_snippet)}</div>
            ` : ''}
            ${result.evidence.response_snippet ? `
                <h4 style="margin-top: 1rem; margin-bottom: 0.5rem;">Response Snippet:</h4>
                <div class="evidence-box">${escapeHtml(result.evidence.response_snippet)}</div>
            ` : ''}
            ${result.evidence.response_status ? `
                <p style="margin-top: 0.5rem;"><strong>Response Status:</strong> ${result.evidence.response_status}</p>
            ` : ''}
        </div>
        ` : ''}
        
        ${result.additional_required_evidence && result.additional_required_evidence.length > 0 ? `
        <div class="result-item">
            <h3>Additional Evidence Required</h3>
            <ul class="indicators-list">
                ${result.additional_required_evidence.map(ev => `<li>${escapeHtml(ev)}</li>`).join('')}
            </ul>
        </div>
        ` : ''}
    `;
    
    resultsSection.container.innerHTML = html;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Event Listeners
configForm.saveBtn.addEventListener('click', saveConfiguration);
configForm.testBtn.addEventListener('click', testConnection);
configForm.fetchModelsBtn.addEventListener('click', fetchAvailableModels);
analysisForm.form.addEventListener('submit', analyzeVulnerability);
resultsSection.clearBtn.addEventListener('click', clearResults);

// Load configuration on page load
async function loadConfiguration() {
    try {
        const response = await fetch(`${API_BASE_URL}/api/config`);
        if (response.ok) {
            const config = await response.json();
            configForm.lmStudioUrl.value = config.lm_studio_url || 'http://localhost:1234/v1';
            configForm.modelName.value = config.model_name || 'local-model';
            configForm.temperature.value = config.temperature || 0.1;
            configForm.maxTokens.value = config.max_tokens || 2048;
            configForm.timeout.value = config.timeout || 120;
        }
    } catch (error) {
        console.error('Failed to load configuration:', error);
    }
}

// Initialize
initTabs();
initPromptToggle();
loadConfiguration();

// Make switchToTab available globally
window.switchToTab = switchToTab;
