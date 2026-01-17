document.addEventListener('DOMContentLoaded', () => {
    // Views
    const dashboardView = document.getElementById('dashboardView');
    const dataView = document.getElementById('dataView');

    // Dashboard Elements
    const savedSheetsList = document.getElementById('savedSheetsList');
    const saveBackendBtn = document.getElementById('saveBackendBtn');
    const newConfigName = document.getElementById('newConfigName');
    const newSheetId = document.getElementById('newSheetId');
    const newSheetName = document.getElementById('newSheetName');
    const newHeaderRow = document.getElementById('newHeaderRow');
    const addSheetTitle = document.querySelector('.add-sheet-card h2');

    // Data View Elements
    const backBtn = document.getElementById('backBtn');
    const viewTitle = document.getElementById('viewTitle');
    const viewSubtitle = document.getElementById('viewSubtitle');
    const fetchBtn = document.getElementById('fetchBtn'); // Existing button (Refresh)

    // Hidden inputs in data view
    const sheetIdInput = document.getElementById('sheetId');
    const sheetNameInput = document.getElementById('sheetName');
    const headerRowInput = document.getElementById('headerRow');

    const filtersSection = document.getElementById('filtersSection');
    const filtersContainer = document.getElementById('filtersContainer');
    const dataSection = document.getElementById('dataSection');
    const tableHeader = document.getElementById('tableHeader');
    const tableBody = document.getElementById('tableBody');
    const noResults = document.getElementById('noResults');

    // State
    let allData = []; // Store the full dataset (Array of Arrays now)
    let headers = []; // Store column headers text
    let savedSheets = JSON.parse(localStorage.getItem('savedSheets')) || [];
    let editingSheetId = null; // Track if we are editing a sheet

    // --- Initialization ---
    renderDashboard();

    // --- Event Listeners ---
    saveBackendBtn.addEventListener('click', saveSheetConfig);
    backBtn.addEventListener('click', showDashboard);
    fetchBtn.addEventListener('click', fetchData); // Manual refresh

    // --- Dashboard Functions ---

    function saveSheetConfig() {
        const name = newConfigName.value.trim();
        const id = newSheetId.value.trim();
        const sheetName = newSheetName.value.trim(); // Optional
        const headerRow = newHeaderRow.value;

        if (!name || !id) {
            alert('Config Name and Sheet ID are required.');
            return;
        }

        if (editingSheetId) {
            // Edit Mode: Update existing
            const index = savedSheets.findIndex(s => s.id === editingSheetId);
            if (index !== -1) {
                savedSheets[index] = {
                    ...savedSheets[index],
                    name,
                    sheetId: id,
                    sheetPageName: sheetName,
                    headerRowStr: headerRow
                };
            }
            editingSheetId = null;
            saveBackendBtn.textContent = 'Save Sheet';
            addSheetTitle.textContent = 'Add New Sheet';
        } else {
            // Add Mode: Create new
            const newSheet = {
                id: Date.now().toString(),
                name,
                sheetId: id,
                sheetPageName: sheetName,
                headerRowStr: headerRow
            };
            savedSheets.push(newSheet);
        }

        localStorage.setItem('savedSheets', JSON.stringify(savedSheets));

        // Clear inputs
        clearForm();
        renderDashboard();
    }

    function clearForm() {
        newConfigName.value = '';
        newSheetId.value = '';
        newSheetName.value = '';
        newHeaderRow.value = '1';
        editingSheetId = null;
        saveBackendBtn.textContent = 'Save Sheet';
        addSheetTitle.textContent = 'Add New Sheet';
    }

    function editSheet(sheet) {
        editingSheetId = sheet.id;
        newConfigName.value = sheet.name;
        newSheetId.value = sheet.sheetId;
        newSheetName.value = sheet.sheetPageName || '';
        newHeaderRow.value = sheet.headerRowStr || '1';

        saveBackendBtn.textContent = 'Update Sheet';
        addSheetTitle.textContent = 'Edit Sheet Configuration';

        document.querySelector('.add-sheet-card').scrollIntoView({ behavior: 'smooth' });
    }

    function renderDashboard() {
        savedSheetsList.innerHTML = '';

        if (savedSheets.length === 0) {
            savedSheetsList.innerHTML = '<div class="empty-state">No saved sheets yet. Add one to get started!</div>';
            return;
        }

        savedSheets.forEach(sheet => {
            const card = document.createElement('div');
            card.className = 'sheet-card';
            card.onclick = (e) => {
                if (e.target.closest('.actions')) return;
                loadSheet(sheet);
            };

            const info = document.createElement('div');
            info.innerHTML = `<h3>${sheet.name}</h3><p class="sheet-meta">ID: ...${sheet.sheetId.slice(-6)}</p>`;

            const actions = document.createElement('div');
            actions.className = 'actions';

            const editBtn = document.createElement('button');
            editBtn.className = 'action-btn edit-btn';
            editBtn.innerText = '✎';
            editBtn.title = 'Edit';
            editBtn.onclick = (e) => {
                e.stopPropagation();
                editSheet(sheet);
            };

            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'action-btn delete-btn';
            deleteBtn.innerHTML = '×';
            deleteBtn.title = 'Delete';
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                deleteSheet(sheet.id);
            };

            actions.appendChild(editBtn);
            actions.appendChild(deleteBtn);

            card.appendChild(info);
            card.appendChild(actions);
            savedSheetsList.appendChild(card);
        });
    }

    function deleteSheet(id) {
        if (!confirm('Are you sure you want to delete this configuration?')) return;
        savedSheets = savedSheets.filter(s => s.id !== id);
        localStorage.setItem('savedSheets', JSON.stringify(savedSheets));
        if (editingSheetId === id) clearForm();
        renderDashboard();
    }

    function showDashboard() {
        dataView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
    }

    function loadSheet(sheet) {
        dashboardView.classList.add('hidden');
        dataView.classList.remove('hidden');

        viewTitle.textContent = sheet.name;
        viewSubtitle.textContent = `Sheet: ${sheet.sheetPageName || 'Default'} | Header Row: ${sheet.headerRowStr}`;

        sheetIdInput.value = sheet.sheetId;
        sheetNameInput.value = sheet.sheetPageName || '';
        headerRowInput.value = sheet.headerRowStr || '1';

        fetchData();
    }


    // --- Data Fetching & Logic ---

    async function fetchData() {
        const sheetId = sheetIdInput.value.trim();
        const sheetName = sheetNameInput.value.trim();
        const headerRowVal = parseInt(headerRowInput.value);
        const headerRowIndex = (isNaN(headerRowVal) || headerRowVal < 1) ? 1 : headerRowVal;

        if (!sheetId) {
            alert('Missing Sheet ID configuration.');
            return;
        }

        let url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv`;
        if (sheetName) {
            url += `&sheet=${encodeURIComponent(sheetName)}`;
        }

        viewSubtitle.textContent = 'Loading data...';
        filtersSection.classList.add('hidden');
        dataSection.classList.add('hidden');

        try {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Failed to fetch: ${response.statusText}`);
            }
            const csvText = await response.text();

            parseCSV(csvText, headerRowIndex);

            viewSubtitle.textContent = `Loaded ${allData.length} records. Headers found: ${headers.slice(0, 3).join(', ')}...`;
            filtersSection.classList.remove('hidden');
            dataSection.classList.remove('hidden');

            renderFilters();
            renderTable(allData);

        } catch (error) {
            console.error('Error fetching data:', error);
            viewSubtitle.textContent = 'Error loading data.';
            alert('Error fetching data. Check Sheet ID, Name, and "Publish to Web" status.');
        }
    }

    // Robust CSV Tokenizer
    function parseCSV(csvText, headerRowIndex = 1) {
        const rows = [];
        let currentRow = [];
        let currentCell = '';
        let inQuotes = false;

        // Normalize line endings
        const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const nextChar = text[i + 1];

            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    // Escaped quote ("") -> Add single quote to cell
                    currentCell += '"';
                    i++; // Skip the 2nd quote
                } else {
                    // Toggle quote state
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                // End of cell
                currentRow.push(currentCell);
                currentCell = '';
            } else if (char === '\n' && !inQuotes) {
                // End of row
                currentRow.push(currentCell);
                rows.push(currentRow);
                currentRow = [];
                currentCell = '';
            } else {
                // Regular character
                currentCell += char;
            }
        }

        // Push last lingering row
        if (currentCell !== '' || currentRow.length > 0) {
            currentRow.push(currentCell);
            rows.push(currentRow);
        }

        // --- Apply Header Row Logic ---
        const targetIndex = headerRowIndex - 1; // 0-based

        if (rows.length <= targetIndex) {
            // Don't alert here if we are showing the picker, just warn in text
            console.warn('Row index out of bounds');
            // But we need to return or handle it.
            // Let's fallback to showing the picker only and no data?
            // Or just alert.
            // alert... might be annoying if user is just exploring.
            // Let's render picker then return.
            return;
        }

        // Headers is the row at targetIndex
        headers = rows[targetIndex].map(h => h.trim());

        // Debug/Feedback: Update subtitle to show what we found
        const previewHeaders = headers.slice(0, 3).join(', ');
        const rowCount = rows.length;
        // We can't easily access DOM here cleanly without passing it or global.
        // But we can `console.log`.
        console.log(`Using Row ${headerRowIndex} as headers. Found:`, headers);

        allData = [];

        // Data is everything after
        for (let i = targetIndex + 1; i < rows.length; i++) {
            const row = rows[i];

            // Validate: check if not empty
            if (row.length > 0 && row.some(cell => cell.trim() !== '')) {
                // We leave the row array as-is. 
                // Filter functions will access by index, matching `headers` index.
                allData.push(row);
            }
        }
    }

    function renderFilters() {
        filtersContainer.innerHTML = '';

        headers.forEach((header, index) => {
            if (!header || header.trim() === '') return;

            const wrapper = document.createElement('div');
            wrapper.className = 'filter-item';

            const label = document.createElement('label');
            label.textContent = header;
            label.setAttribute('for', `filter-${index}`);

            const input = document.createElement('input');
            input.type = 'text';
            input.id = `filter-${index}`;
            input.dataset.colIndex = index; // Store column index
            input.className = 'filter-input';
            input.placeholder = `Search...`;
            input.setAttribute('list', `list-${index}`);

            const datalist = document.createElement('datalist');
            datalist.id = `list-${index}`;

            const uniqueValues = getUniqueValues(index);
            uniqueValues.forEach(val => {
                const option = document.createElement('option');
                option.value = val;
                datalist.appendChild(option);
            });

            input.addEventListener('input', filterData);

            wrapper.appendChild(label);
            wrapper.appendChild(input);
            wrapper.appendChild(datalist);
            filtersContainer.appendChild(wrapper);
        });
    }

    function getUniqueValues(colIndex) {
        const values = new Set();
        allData.forEach(row => {
            const val = row[colIndex];
            if (val && val.trim() !== '') {
                values.add(val.trim());
            }
        });
        return Array.from(values).sort();
    }

    function filterData() {
        const activeFilters = new Map(); // Map colIndex -> value

        // Collect inputs
        const inputs = document.querySelectorAll('.filter-input');
        inputs.forEach(input => {
            const val = input.value.toLowerCase().trim();
            if (val) {
                activeFilters.set(parseInt(input.dataset.colIndex), val);
            }
        });

        // 1. Filter main data
        const finalFilteredData = allData.filter(row => {
            return checkRowMatch(row, activeFilters);
        });

        renderTable(finalFilteredData);

        // 2. Cascade Dropdowns
        inputs.forEach(input => {
            const targetIndex = parseInt(input.dataset.colIndex);

            // Filters excluding this one
            const otherFilters = new Map(activeFilters);
            otherFilters.delete(targetIndex);

            const availableRows = allData.filter(row => {
                return checkRowMatch(row, otherFilters);
            });

            const uniqueValues = new Set();
            availableRows.forEach(row => {
                const val = row[targetIndex];
                if (val && val.trim() !== '') {
                    uniqueValues.add(val.trim());
                }
            });

            updateDatalist(targetIndex, Array.from(uniqueValues).sort());
        });
    }

    function checkRowMatch(row, filtersMap) {
        for (const [colIndex, filterVal] of filtersMap.entries()) {
            const cellVal = String(row[colIndex] || '').toLowerCase();
            if (!cellVal.includes(filterVal)) return false;
        }
        return true;
    }

    function updateDatalist(index, values) {
        const datalist = document.getElementById(`list-${index}`);
        if (!datalist) return;
        datalist.innerHTML = '';
        values.forEach(val => {
            const option = document.createElement('option');
            option.value = val;
            datalist.appendChild(option);
        });
    }

    function renderTable(data) {
        // Headers
        tableHeader.innerHTML = '';
        headers.forEach(header => {
            const th = document.createElement('th');
            th.textContent = header;
            tableHeader.appendChild(th);
        });

        // Body
        tableBody.innerHTML = '';

        if (data.length === 0) {
            noResults.classList.remove('hidden');
        } else {
            noResults.classList.add('hidden');
            data.forEach(row => {
                const tr = document.createElement('tr');
                headers.forEach((_, index) => {
                    const td = document.createElement('td');
                    td.textContent = row[index] || '';
                    tr.appendChild(td);
                });
                tableBody.appendChild(tr);
            });
        }
    }
});
