document.addEventListener('DOMContentLoaded', () => {
    // Views
    const dashboardView = document.getElementById('dashboardView');
    const dataView = document.getElementById('dataView');

    // Dashboard Elements
    const savedSheetsList = document.getElementById('savedSheetsList');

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
    const MASTER_SHEET_ID = '1kdCAvqNfw7qoxZZ3VDhTKpHIviOOE6ZFQ6L7TjpRraM';
    let allData = []; // Store the full dataset (Array of Arrays now)
    let headers = []; // Store column headers text
    let availableSheets = []; // Stores sheets loaded from Master Sheet

    // --- Initialization ---
    initApp();

    // --- Event Listeners ---
    backBtn.addEventListener('click', showDashboard);
    fetchBtn.addEventListener('click', fetchData); // Manual refresh

    // --- Dashboard Functions ---

    async function initApp() {
        renderLoadingDashboard();
        await fetchMasterSheet();
    }

    function renderLoadingDashboard() {
        savedSheetsList.innerHTML = '<div class="empty-state">Loading Master Sheet configurations...</div>';
    }

    async function fetchMasterSheet() {
        const url = `https://docs.google.com/spreadsheets/d/${MASTER_SHEET_ID}/gviz/tq?tqx=out:csv`;
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch Master Sheet');
            const csvText = await response.text();

            // Use our helper to parse the master sheet too
            const rows = parseRawCSV(csvText);

            // Assume Row 1 is headers: sheet_name, sheet_id, sheet_page_name, header_row
            // We need to map standard columns directly or simple index access
            if (rows.length < 2) {
                savedSheetsList.innerHTML = '<div class="empty-state">Master Sheet is empty.</div>';
                return;
            }

            // Simple mapper: assuming order: Name, ID, Page, HeaderRow
            // Or we can find indices by header name for robustness.
            const headerRow = rows[0].map(h => h.toLowerCase().trim());
            const colName = headerRow.indexOf('sheet_name');
            const colId = headerRow.indexOf('sheet_id');
            const colPage = headerRow.indexOf('sheet_page_name');
            const colHeaderRow = headerRow.indexOf('header_row');

            if (colName === -1 || colId === -1) {
                savedSheetsList.innerHTML = '<div class="empty-state">Master Sheet is missing required columns (sheet_name, sheet_id).</div>';
                return;
            }

            availableSheets = rows.slice(1).map(row => {
                // Ensure row has enough columns
                if (row.length <= colId) return null;

                return {
                    name: row[colName] || 'Unnamed Sheet',
                    sheetId: row[colId],
                    sheetPageName: colPage !== -1 ? row[colPage] : '',
                    headerRowStr: colHeaderRow !== -1 ? row[colHeaderRow] : '1'
                };
            }).filter(s => s !== null && s.sheetId); // Filter empty rows

            renderDashboard();

        } catch (error) {
            console.error(error);
            savedSheetsList.innerHTML = `<div class="empty-state" style="color:red">Error loading Master Sheet: ${error.message}</div>`;
        }
    }

    function renderDashboard() {
        savedSheetsList.innerHTML = '';

        if (availableSheets.length === 0) {
            savedSheetsList.innerHTML = '<div class="empty-state">No sheets found in Master Sheet.</div>';
            return;
        }

        availableSheets.forEach(sheet => {
            const card = document.createElement('div');
            card.className = 'sheet-card';
            card.onclick = () => loadSheet(sheet);

            const info = document.createElement('div');
            info.innerHTML = `<h3>${sheet.name}</h3><p class="sheet-meta">ID: ...${sheet.sheetId.slice(-6)}</p>`;

            // No edit/delete actions for master-sheet driven items

            card.appendChild(info);
            savedSheetsList.appendChild(card);
        });
    }

    function showDashboard() {
        dataView.classList.add('hidden');
        dashboardView.classList.remove('hidden');
    }

    function loadSheet(sheet) {
        dashboardView.classList.add('hidden');
        dataView.classList.remove('hidden');

        viewTitle.textContent = sheet.name;
        viewSubtitle.textContent = 'Loading...';

        sheetIdInput.value = sheet.sheetId;
        sheetNameInput.value = sheet.sheetPageName || '';
        headerRowInput.value = sheet.headerRowStr || '1';

        fetchData();
    }

    // Helper helper for master sheet parsing (simplified version of robust parser)
    // Actually we can reuse `parseCSV` logic but `parseCSV` modifies `allData` state.
    // Let's modify `parseCSV` to be more pure or extract the tokenizer.
    // I'll extract the tokenizer to `parseRawCSV` below.

    function parseRawCSV(csvText) {
        const rows = [];
        let currentRow = [];
        let currentCell = '';
        let inQuotes = false;

        const text = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        for (let i = 0; i < text.length; i++) {
            const char = text[i];
            const nextChar = text[i + 1];

            if (char === '"') {
                if (inQuotes && nextChar === '"') {
                    currentCell += '"';
                    i++;
                } else {
                    inQuotes = !inQuotes;
                }
            } else if (char === ',' && !inQuotes) {
                currentRow.push(currentCell);
                currentCell = '';
            } else if (char === '\n' && !inQuotes) {
                currentRow.push(currentCell);
                rows.push(currentRow);
                currentRow = [];
                currentCell = '';
            } else {
                currentCell += char;
            }
        }
        if (currentCell !== '' || currentRow.length > 0) {
            currentRow.push(currentCell);
            rows.push(currentRow);
        }
        return rows;
    }

    /* Old saveBackendBtn logic removed */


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

    function parseCSV(csvText, headerRowIndex = 1) {
        // Reuse robust tokenizer
        const rows = parseRawCSV(csvText);

        // --- Apply Header Row Logic ---
        const targetIndex = headerRowIndex - 1; // 0-based

        if (rows.length <= targetIndex) {
            console.warn('Row index out of bounds');
            alert('Error: Not enough rows for specified Header Row.');
            return;
        }

        // Headers is the row at targetIndex
        headers = rows[targetIndex].map(h => h.trim());

        // Debug/Feedback
        console.log(`Using Row ${headerRowIndex} as headers. Found:`, headers);

        allData = [];

        // Data is everything after
        for (let i = targetIndex + 1; i < rows.length; i++) {
            const row = rows[i];
            // Validate: check if not empty
            if (row.length > 0 && row.some(cell => cell.trim() !== '')) {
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
