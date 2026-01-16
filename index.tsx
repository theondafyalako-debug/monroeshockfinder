import React, { useState, useEffect, useMemo } from 'react';
import ReactDOM from 'react-dom/client';

// --- Configuration ---
const SHEET_ID = '1qsYUx5RXWwD0PEG2o43yEtfW-583rK07rXYpLKlfb3s';
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv`;

// --- Types ---
interface PartData {
  [key: string]: string;
}

// --- Helpers ---

// Robust CSV Parser
const parseCSV = (text: string): PartData[] => {
  const lines = text.split('\n').filter(l => l.trim());
  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());
  
  const data: PartData[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const regex = /,(?=(?:(?:[^"]*"){2})*[^"]*$)/; 
    const values = line.split(regex).map(val => val.trim().replace(/^"|"$/g, ''));
    
    if (values.length === headers.length) {
      const row: PartData = {};
      headers.forEach((h, index) => {
        row[h] = values[index];
      });
      data.push(row);
    }
  }
  return data;
};

// Identify column names dynamically
const getColumnKey = (headers: string[], possibleNames: string[]): string | undefined => {
  return headers.find(h => possibleNames.some(n => h.includes(n)));
};

// --- Components ---

const Header = () => (
  <header className="bg-[#0b0b0b] text-white">
    <div className="container mx-auto px-4 h-20 flex items-center justify-between">
      {/* Logo Section */}
      <div className="flex items-center gap-4">
        <div className="text-[#FFC600] text-3xl">
          <i className="fa-solid fa-gear fa-spin-pulse" style={{ animationDuration: '3s' }}></i>
        </div>
        <div className="flex flex-col">
          <h1 className="text-2xl font-bold tracking-wide uppercase leading-none text-white">
            Part Number Finder
          </h1>
          <span className="text-xs text-gray-500 tracking-wider uppercase mt-1">
            Your Complete Auto Parts Solution
          </span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="hidden md:flex gap-8 text-sm font-semibold text-white">
        <a href="#" className="hover:text-[#FFC600] transition-colors">Home</a>
        <a href="#" className="hover:text-[#FFC600] transition-colors">About Us</a>
        <a href="#" className="text-[#FFC600] hover:text-[#FFC600] transition-colors">Part Finder</a>
        <a href="#" className="hover:text-[#FFC600] transition-colors">Contact</a>
      </nav>
      
      {/* Mobile Menu Icon */}
      <div className="md:hidden text-white text-xl">
        <i className="fa-solid fa-bars"></i>
      </div>
    </div>
  </header>
);

const Loader = () => (
  <div className="flex justify-center items-center py-20">
    <div className="animate-spin rounded-full h-12 w-12 border-t-4 border-b-4 border-[#FFC600]"></div>
  </div>
);

const App = () => {
  const [data, setData] = useState<PartData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filter States
  const [selectedMake, setSelectedMake] = useState('');
  const [selectedModel, setSelectedModel] = useState('');
  const [selectedYear, setSelectedYear] = useState('');
  const [partNumberSearch, setPartNumberSearch] = useState('');
  
  // Trigger search on button click
  const [searchTriggered, setSearchTriggered] = useState(false);

  // Column Mapping Keys
  const [keys, setKeys] = useState({ year: '', make: '', model: '', part: '' });

  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch(CSV_URL);
        if (!response.ok) throw new Error('Failed to fetch data sheet');
        const text = await response.text();
        const parsedData = parseCSV(text);
        
        if (parsedData.length > 0) {
          const headers = Object.keys(parsedData[0]);
          
          const yearKey = getColumnKey(headers, ['year', 'yr']) || headers[0];
          const makeKey = getColumnKey(headers, ['make', 'brand', 'mfg']) || headers[1];
          const modelKey = getColumnKey(headers, ['model', 'mod']) || headers[2];
          const partKey = getColumnKey(headers, ['part', 'no', 'num']) || headers[3];

          setKeys({ year: yearKey, make: makeKey, model: modelKey, part: partKey });
          setData(parsedData);
        } else {
          setError('No data found in the spreadsheet.');
        }
      } catch (err) {
        setError('Could not load part database. Please try again later.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  // --- Derived Data for Dropdowns (Make -> Model -> Year Flow) ---

  const makes = useMemo(() => {
    if (!keys.make) return [];
    const unique = new Set(data.map(item => item[keys.make]).filter(Boolean));
    return Array.from(unique).sort();
  }, [data, keys.make]);

  const models = useMemo(() => {
    if (!selectedMake || !keys.model) return [];
    const filtered = data.filter(item => item[keys.make] === selectedMake);
    const unique = new Set(filtered.map(item => item[keys.model]).filter(Boolean));
    return Array.from(unique).sort();
  }, [data, selectedMake, keys]);

  const years = useMemo(() => {
    if (!selectedModel || !keys.year) return [];
    const filtered = data.filter(item => 
      item[keys.make] === selectedMake && 
      item[keys.model] === selectedModel
    );
    const unique = new Set(filtered.map(item => item[keys.year]).filter(Boolean));
    return Array.from(unique).sort().reverse();
  }, [data, selectedMake, selectedModel, keys]);

  // --- Filtering Results ---
  const results = useMemo(() => {
    if (!searchTriggered) return [];

    return data.filter(item => {
      const matchMake = selectedMake ? item[keys.make] === selectedMake : true;
      const matchModel = selectedModel ? item[keys.model] === selectedModel : true;
      const matchYear = selectedYear ? item[keys.year] === selectedYear : true;
      const matchPart = partNumberSearch 
        ? (item[keys.part] || '').toLowerCase().includes(partNumberSearch.toLowerCase()) 
        : true;

      // Ensure at least one filter is active to show results
      if (!selectedMake && !selectedModel && !selectedYear && !partNumberSearch) return false;

      return matchMake && matchModel && matchYear && matchPart;
    });
  }, [data, searchTriggered, selectedMake, selectedModel, selectedYear, partNumberSearch, keys]);

  const handleSearch = () => {
    setSearchTriggered(true);
  };

  const handleReset = () => {
    setSelectedMake('');
    setSelectedModel('');
    setSelectedYear('');
    setPartNumberSearch('');
    setSearchTriggered(false);
  };

  if (loading) return <div className="min-h-screen flex flex-col bg-white"><Header /><Loader /></div>;
  if (error) return <div className="min-h-screen flex flex-col bg-white"><Header /><div className="p-10 text-center text-red-600 font-bold">{error}</div></div>;

  return (
    <div className="min-h-screen flex flex-col font-sans bg-white">
      <Header />
      
      {/* Sub Header / Breadcrumbs */}
      <div className="bg-white py-4 container mx-auto px-4">
        <button className="bg-[#111111] text-white px-6 py-3 text-xs font-bold uppercase tracking-wider rounded-sm">
          Vehicle Applications
        </button>
      </div>

      {/* Main Content Area */}
      <main className="container mx-auto px-4 pb-12">
        
        {/* Top Controls */}
        <div className="mb-6">
          <div className="w-48 h-32 border-2 border-[#FFC600] rounded-lg flex flex-col items-center justify-center mb-4 bg-white">
            <i className="fa-solid fa-car-side text-3xl text-[#111] mb-2"></i>
            <span className="text-xs font-bold uppercase tracking-wide text-[#111]">All Vehicles</span>
          </div>
          <button onClick={handleReset} className="flex items-center gap-2 text-gray-500 text-xs font-bold uppercase tracking-wider hover:text-[#111]">
            <i className="fa-solid fa-arrow-left"></i> Back to Home
          </button>
        </div>

        {/* Search Banner */}
        <div className="bg-[#111111] rounded-xl p-8 shadow-2xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            
            {/* Left Title Area */}
            <div className="lg:col-span-3">
              <h2 className="text-[#FFC600] text-4xl lg:text-5xl font-black uppercase leading-none mb-2">
                Shock<br/>Finder
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-gray-400 text-xs font-bold uppercase tracking-widest">Searching:</span>
                <span className="text-white text-xs font-bold uppercase tracking-widest">General Parts</span>
              </div>
              <div className="mt-4 h-1 w-12 bg-[#FFC600]"></div>
            </div>

            {/* Right Form Area */}
            <div className="lg:col-span-9">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                
                {/* Manufacturer */}
                <div>
                  <label className="block text-gray-400 text-[10px] font-bold uppercase mb-2">Manufacturer</label>
                  <div className="relative">
                    <select 
                      value={selectedMake}
                      onChange={(e) => { setSelectedMake(e.target.value); setSelectedModel(''); setSelectedYear(''); }}
                      className="w-full bg-gray-100 text-[#111] text-sm font-semibold rounded h-10 px-3 appearance-none focus:outline-none focus:ring-2 focus:ring-[#FFC600]"
                    >
                      <option value="">Select Manufacturer</option>
                      {makes.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-500">
                      <i className="fa-solid fa-caret-down"></i>
                    </div>
                  </div>
                </div>

                {/* Model */}
                <div>
                  <label className="block text-gray-400 text-[10px] font-bold uppercase mb-2">Model</label>
                  <div className="relative">
                    <select 
                      value={selectedModel}
                      onChange={(e) => { setSelectedModel(e.target.value); setSelectedYear(''); }}
                      disabled={!selectedMake}
                      className="w-full bg-gray-100 text-[#111] text-sm font-semibold rounded h-10 px-3 appearance-none focus:outline-none focus:ring-2 focus:ring-[#FFC600] disabled:opacity-50"
                    >
                      <option value="">Select Model</option>
                      {models.map(m => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-500">
                      <i className="fa-solid fa-caret-down"></i>
                    </div>
                  </div>
                </div>

                {/* Variant / Year */}
                <div>
                  <label className="block text-gray-400 text-[10px] font-bold uppercase mb-2">Variant / Year</label>
                  <div className="relative">
                    <select 
                      value={selectedYear}
                      onChange={(e) => setSelectedYear(e.target.value)}
                      disabled={!selectedModel}
                      className="w-full bg-gray-100 text-[#111] text-sm font-semibold rounded h-10 px-3 appearance-none focus:outline-none focus:ring-2 focus:ring-[#FFC600] disabled:opacity-50"
                    >
                      <option value="">Select Option</option>
                      {years.map(y => <option key={y} value={y}>{y}</option>)}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-gray-500">
                      <i className="fa-solid fa-caret-down"></i>
                    </div>
                  </div>
                </div>

                {/* Part Number */}
                <div>
                  <label className="block text-gray-400 text-[10px] font-bold uppercase mb-2">Part Number</label>
                  <input 
                    type="text"
                    value={partNumberSearch}
                    onChange={(e) => setPartNumberSearch(e.target.value)}
                    placeholder="Enter part #"
                    className="w-full bg-white text-[#111] text-sm font-semibold rounded h-10 px-3 focus:outline-none focus:ring-2 focus:ring-[#FFC600]"
                  />
                </div>

              </div>

              {/* Action Buttons */}
              <div className="flex gap-4">
                <button 
                  onClick={handleSearch}
                  className="bg-[#d4a000] hover:bg-[#FFC600] text-[#111] text-sm font-bold uppercase px-8 py-3 rounded flex items-center gap-2 transition-colors"
                >
                  <i className="fa-solid fa-magnifying-glass"></i> Find Parts
                </button>
                <button 
                  onClick={handleReset}
                  className="bg-transparent border border-gray-600 hover:border-white text-gray-300 hover:text-white text-sm font-bold uppercase px-8 py-3 rounded flex items-center gap-2 transition-colors"
                >
                  <i className="fa-solid fa-rotate-right"></i> Reset
                </button>
              </div>
            </div>

          </div>
        </div>

        {/* Results Section */}
        {searchTriggered && (
          <div className="mt-12">
            <h3 className="text-xl font-bold text-[#111] uppercase border-b pb-4 mb-6">
              Search Results <span className="text-gray-400 text-sm ml-2">({results.length} Found)</span>
            </h3>
            
            {results.length === 0 ? (
              <div className="bg-gray-50 border-l-4 border-[#FFC600] p-6">
                <p className="text-gray-600 font-medium">No parts found matching your criteria. Please try different filters.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {results.map((part, idx) => (
                  <div key={idx} className="bg-white border border-gray-200 rounded shadow-sm hover:shadow-lg transition-shadow group flex flex-col">
                    <div className="h-48 bg-gray-100 relative flex items-center justify-center overflow-hidden">
                       <i className="fa-solid fa-shock-absorber text-6xl text-gray-300 group-hover:scale-110 transition-transform duration-500"></i>
                       <div className="absolute top-0 right-0 bg-[#FFC600] text-[#111] text-[10px] font-black uppercase px-2 py-1">
                         {part['position'] || 'Part'}
                       </div>
                    </div>
                    <div className="p-4 flex-1 flex flex-col">
                      <div className="text-xs text-gray-400 font-bold uppercase mb-1">
                        {part[keys.make]} {part[keys.model]}
                      </div>
                      <h4 className="text-lg font-black text-[#111] mb-2">
                        {part[keys.part] || 'Part Number N/A'}
                      </h4>
                      <p className="text-xs text-gray-600 mb-4 line-clamp-2 flex-1">
                        {part['description'] || part['product_type'] || 'Automotive replacement part.'}
                      </p>
                      
                      <div className="border-t pt-4">
                        <button className="w-full bg-[#111] text-white hover:bg-[#333] py-2 text-xs font-bold uppercase rounded transition-colors">
                          View Details
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

      </main>

      {/* Footer Spacer */}
      <footer className="mt-auto bg-[#111] text-gray-500 py-6 text-center text-xs">
        &copy; {new Date().getFullYear()} Part Number Finder. All rights reserved.
      </footer>
    </div>
  );
};

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(<App />);