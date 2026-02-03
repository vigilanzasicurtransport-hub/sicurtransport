
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { Shift } from './types';
import { calculateDuration, getTodayDate, formatMinutesToHHMM } from './utils/timeUtils';
import { parseNaturalLanguageShift } from './services/geminiService';
import SummaryCard from './components/SummaryCard';

const SERVICE_TYPES = [
  "TV RAGUSA",
  "TV MODICA",
  "TV VITTORIA",
  "TRASPORTO VALORI",
  "ASSISTENZA TECNICA I LIVELLO",
  "ASSISTENZA TECNICA II LIVELLO",
  "ASSISTENZA TECNICA S3 CASH",
  "NAVETTA CATANIA",
  "SCORTA CATANIA",
  "L.104",
  "ROL",
  "FERIE",
  "FESTIVO",
  "MALATTIA",
  "RIPOSO"
];

const App: React.FC = () => {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [date, setDate] = useState(getTodayDate());
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // Dati Operatore
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');

  // Filtri temporali
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // Sessione 1
  const [startTime, setStartTime] = useState('07:00');
  const [endTime, setEndTime] = useState('14:00');
  const [label1, setLabel1] = useState(SERVICE_TYPES[0]);
  
  // Sessione 2 (opzionale)
  const [isSplitShift, setIsSplitShift] = useState(false);
  const [startTime2, setStartTime2] = useState('14:00');
  const [endTime2, setEndTime2] = useState('20:00');
  const [label2, setLabel2] = useState(SERVICE_TYPES[0]);
  
  const [aiInput, setAiInput] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'manual' | 'ai'>('manual');

  // Caricamento iniziale
  useEffect(() => {
    const savedShifts = localStorage.getItem('sicur_shifts');
    const savedProfile = localStorage.getItem('sicur_profile');
    if (savedShifts) setShifts(JSON.parse(savedShifts));
    if (savedProfile) {
      const { n, s } = JSON.parse(savedProfile);
      setName(n || '');
      setSurname(s || '');
    }
  }, []);

  // Salvataggio automatico
  useEffect(() => {
    localStorage.setItem('sicur_shifts', JSON.stringify(shifts));
  }, [shifts]);

  useEffect(() => {
    localStorage.setItem('sicur_profile', JSON.stringify({ n: name, s: surname }));
  }, [name, surname]);

  const filteredShifts = useMemo(() => {
    return shifts
      .filter(s => {
        const d = new Date(s.date);
        return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [shifts, selectedMonth, selectedYear]);

  const totalMinutesFiltered = useMemo(() => {
    return filteredShifts.reduce((acc, curr) => acc + curr.durationMinutes, 0);
  }, [filteredShifts]);

  const addShift = useCallback(() => {
    const newShiftsToAdd: Shift[] = [];
    const duration1 = calculateDuration(startTime, endTime);
    if (duration1 <= 0) { alert("Errore Servizio 1: Controllare orario fine."); return; }
    
    newShiftsToAdd.push({
      id: uuidv4(),
      date,
      startTime,
      endTime,
      durationMinutes: duration1,
      label: label1
    });

    if (isSplitShift) {
      const duration2 = calculateDuration(startTime2, endTime2);
      if (duration2 <= 0) { alert("Errore Servizio 2: Controllare orario fine."); return; }
      newShiftsToAdd.push({
        id: uuidv4(),
        date,
        startTime: startTime2,
        endTime: endTime2,
        durationMinutes: duration2,
        label: label2
      });
    }

    setShifts(prev => [...newShiftsToAdd, ...prev]);
  }, [date, startTime, endTime, startTime2, endTime2, label1, label2, isSplitShift]);

  const removeShift = (id: string) => setShifts(prev => prev.filter(s => s.id !== id));
  
  const clearAll = () => {
    if(confirm("Attenzione: Questo cancellerà permanentemente tutti i turni salvati. Continuare?")) {
      setShifts([]);
    }
  };

  const exportData = () => {
    const backup = {
      shifts,
      profile: { n: name, s: surname },
      version: "1.0",
      timestamp: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_turni_sicur_${surname || 'utente'}_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = JSON.parse(e.target?.result as string);
        if (data.shifts && Array.isArray(data.shifts)) {
          if (confirm(`Trovati ${data.shifts.length} turni. Vuoi sovrascrivere i dati attuali?`)) {
            setShifts(data.shifts);
            if (data.profile) {
              setName(data.profile.n || '');
              setSurname(data.profile.s || '');
            }
            alert("Ripristino completato con successo!");
          }
        }
      } catch (err) {
        alert("Errore: Il file non è un backup valido.");
      }
    };
    reader.readAsText(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAiParsing = async () => {
    if (!aiInput.trim()) return;
    setIsAiLoading(true);
    try {
      const parsedShifts = await parseNaturalLanguageShift(aiInput);
      if (parsedShifts && Array.isArray(parsedShifts)) {
        const mapped = parsedShifts.map((ps: any) => ({
          id: uuidv4(),
          date: ps.date,
          startTime: ps.startTime,
          endTime: ps.endTime,
          durationMinutes: calculateDuration(ps.startTime, ps.endTime),
          label: ps.label || SERVICE_TYPES[0]
        }));
        setShifts(prev => [...mapped, ...prev]);
        setAiInput('');
        setActiveTab('manual');
      }
    } catch (e) {
      alert("Errore interpretazione AI.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const monthName = new Date(selectedYear, selectedMonth).toLocaleDateString('it-IT', { month: 'long' });
    
    // Header
    doc.setFillColor(15, 23, 42); // Navy
    doc.rect(0, 0, 210, 45, 'F');
    
    doc.setTextColor(251, 191, 36); // Gold
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.text('SICURTRANSPORT', 15, 20);
    
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('RAPPORTO MENSILE SERVIZI OPERATIVI - GPG', 15, 30);
    doc.text(`PERIODO: ${monthName.toUpperCase()} ${selectedYear}`, 195, 30, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.text(`OPERATORE: ${name.toUpperCase()} ${surname.toUpperCase()}`, 15, 38);

    // Table
    const tableData = filteredShifts.map(s => [
      new Date(s.date).toLocaleDateString('it-IT'),
      s.label,
      s.startTime,
      s.endTime,
      formatMinutesToHHMM(s.durationMinutes)
    ]);

    // Use type casting to access autoTable provided by jspdf-autotable plugin
    (doc as any).autoTable({
      startY: 55,
      head: [['Data', 'Tipo Servizio', 'Inizio', 'Fine', 'Durata']],
      body: tableData,
      headStyles: { fillStyle: 'F', fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      styles: { fontSize: 8, cellPadding: 3 },
      margin: { left: 15, right: 15 }
    });

    // Summary at bottom
    const finalY = (doc as any).lastAutoTable.finalY + 15;
    doc.setDrawColor(226, 232, 240);
    doc.line(15, finalY - 5, 195, finalY - 5);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text(`TOTALE ORE NEL PERIODO:`, 15, finalY);
    doc.text(formatMinutesToHHMM(totalMinutesFiltered), 195, finalY, { align: 'right' });
    
    doc.setFont('helvetica', 'normal');
    doc.text(`Totale Decimale:`, 15, finalY + 7);
    doc.text((totalMinutesFiltered / 60).toFixed(2), 195, finalY + 7, { align: 'right' });

    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(`Documento ufficiale generato per uso interno Sicurtransport - ${new Date().toLocaleString('it-IT')}`, 105, 285, { align: 'center' });

    doc.save(`Sicurtransport_${surname}_${monthName}.pdf`);
  };

  const months = [
    "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
    "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"
  ];

  return (
    <div className="min-h-screen bg-[#f8fafc] pb-20 font-sans selection:bg-amber-100 selection:text-amber-900">
      <header className="bg-[#0f172a] text-white border-b border-amber-500/30 sticky top-0 z-50 shadow-2xl">
        <div className="max-w-5xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="bg-amber-500 p-2 rounded-xl">
              <svg className="w-8 h-8 text-[#0f172a]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 8l1.09 2.22 2.45.36-1.77 1.72.42 2.45L12 13.58l-2.19 1.15.42-2.45-1.77-1.72 2.45-.36L12 8z"/>
              </svg>
            </div>
            <div>
              <h1 className="font-black text-xl tracking-tighter uppercase italic leading-none">Sicurtransport</h1>
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-amber-500 font-bold uppercase tracking-[0.3em]">Orario Turni GPG</span>
                <span className="w-1 h-1 bg-slate-600 rounded-full"></span>
                <span className="text-[9px] text-emerald-400 font-bold uppercase tracking-widest flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse"></span>
                  Autosave Attivo
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
             <button onClick={exportData} title="Esporta Backup Dati" className="p-2.5 text-slate-400 hover:text-amber-400 border border-slate-700 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
            </button>
            <button onClick={() => fileInputRef.current?.click()} title="Importa Backup Dati" className="p-2.5 text-slate-400 hover:text-blue-400 border border-slate-700 rounded-xl transition-colors">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
            </button>
            <input type="file" ref={fileInputRef} onChange={importData} accept=".json" className="hidden" />
            <div className="w-px h-6 bg-slate-700 mx-1"></div>
            <button onClick={clearAll} className="text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-red-400 border border-slate-700 px-3 py-2 rounded-lg transition-colors">
              Reset
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          <div className="lg:col-span-12">
            <SummaryCard totalMinutes={totalMinutesFiltered} count={filteredShifts.length} />
          </div>

          <div className="lg:col-span-5 space-y-6">
            {/* Profilo Operatore */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-200">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">Dati Guardia Giurata</h3>
              <div className="grid grid-cols-2 gap-4">
                <input 
                  type="text" 
                  placeholder="Nome" 
                  value={name} 
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm focus:border-amber-500 outline-none" 
                />
                <input 
                  type="text" 
                  placeholder="Cognome" 
                  value={surname} 
                  onChange={(e) => setSurname(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-sm focus:border-amber-500 outline-none" 
                />
              </div>
            </div>

            <div className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="flex bg-slate-50 border-b border-slate-100">
                <button onClick={() => setActiveTab('manual')} className={`flex-1 py-4 text-xs font-black uppercase tracking-widest ${activeTab === 'manual' ? 'text-white bg-[#1e293b]' : 'text-slate-400'}`}>
                  Inserimento
                </button>
                <button onClick={() => setActiveTab('ai')} className={`flex-1 py-4 text-xs font-black uppercase tracking-widest ${activeTab === 'ai' ? 'text-white bg-[#1e293b]' : 'text-slate-400'}`}>
                  Smart Scan
                </button>
              </div>

              <div className="p-8">
                {activeTab === 'manual' ? (
                  <div className="space-y-6">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Data Servizio</label>
                      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-5 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:border-amber-500 outline-none font-bold text-slate-700" />
                    </div>

                    <div className="space-y-4">
                      {/* Sessione 1 */}
                      <div className="p-5 bg-[#0f172a]/5 rounded-2xl border border-slate-100">
                        <label className="block text-[10px] font-black text-[#0f172a] uppercase tracking-widest mb-3">Postazione / Servizio 1</label>
                        <select 
                          value={label1} 
                          onChange={(e) => setLabel1(e.target.value)} 
                          className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl font-bold text-xs mb-4 outline-none focus:border-amber-500"
                        >
                          {SERVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                        <div className="grid grid-cols-2 gap-4">
                          <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl font-bold text-sm" />
                          <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl font-bold text-sm" />
                        </div>
                      </div>

                      <button onClick={() => setIsSplitShift(!isSplitShift)} className={`w-full py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border-2 border-dashed ${isSplitShift ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-400 border-slate-200'}`}>
                        {isSplitShift ? "- Rimuovi turno spezzato" : "+ Aggiungi turno spezzato / straordinario"}
                      </button>

                      {isSplitShift && (
                        <div className="p-5 bg-amber-50/30 rounded-2xl border border-amber-100 animate-in zoom-in-95">
                          <label className="block text-[10px] font-black text-amber-600 uppercase tracking-widest mb-3">Postazione / Servizio 2</label>
                          <select 
                            value={label2} 
                            onChange={(e) => setLabel2(e.target.value)} 
                            className="w-full px-4 py-2.5 bg-white border border-amber-200 rounded-xl font-bold text-xs mb-4 outline-none focus:border-amber-500"
                          >
                            {SERVICE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                          <div className="grid grid-cols-2 gap-4">
                            <input type="time" value={startTime2} onChange={(e) => setStartTime2(e.target.value)} className="w-full px-4 py-3 bg-white border-amber-100 border rounded-xl font-bold text-sm" />
                            <input type="time" value={endTime2} onChange={(e) => setEndTime2(e.target.value)} className="w-full px-4 py-3 bg-white border-amber-100 border rounded-xl font-bold text-sm" />
                          </div>
                        </div>
                      )}
                    </div>

                    <button onClick={addShift} className="w-full bg-[#0f172a] hover:bg-[#1e293b] text-white font-black py-5 rounded-2xl shadow-xl transition-all transform active:scale-95 uppercase tracking-widest text-xs">
                      Registra in Rapporto
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <textarea rows={6} value={aiInput} onChange={(e) => setAiInput(e.target.value)} placeholder="Incolla qui il rapporto o scrivi a voce..." className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-3xl outline-none text-sm font-medium text-slate-700"></textarea>
                    <button onClick={handleAiParsing} disabled={isAiLoading || !aiInput.trim()} className={`w-full font-black py-5 rounded-2xl transition-all uppercase tracking-widest text-xs ${isAiLoading ? 'bg-slate-100 text-slate-400' : 'bg-amber-500 text-[#0f172a]'}`}>
                      {isAiLoading ? "Analisi Sistema..." : "Analizza Testo Servizio"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl shadow-sm border border-slate-100 p-6 mb-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <h2 className="font-black text-slate-800 flex items-center gap-3 uppercase tracking-widest text-sm">
                  <span className="w-2 h-6 bg-amber-500 rounded-full"></span>
                  Registro Operativo
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <select value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))} className="bg-slate-50 border border-slate-200 text-xs font-bold rounded-lg px-2 py-1.5 outline-none focus:border-amber-500">
                    {months.map((m, i) => <option key={i} value={i}>{m}</option>)}
                  </select>
                  <select value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))} className="bg-slate-50 border border-slate-200 text-xs font-bold rounded-lg px-2 py-1.5 outline-none focus:border-amber-500">
                    {[2024, 2025, 2026].map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <button onClick={exportToPDF} disabled={filteredShifts.length === 0} className="bg-[#1e293b] text-white text-[10px] font-black uppercase tracking-widest px-4 py-2.3 rounded-xl disabled:opacity-50 hover:bg-[#0f172a] transition-colors shadow-lg shadow-slate-200">
                    PDF Report
                  </button>
                </div>
              </div>
            </div>
            
            <div className="space-y-4">
              {filteredShifts.map((shift) => (
                <div key={shift.id} className="group bg-white rounded-3xl p-5 shadow-sm border border-slate-100 flex items-center justify-between hover:border-amber-200 transition-all hover:shadow-md">
                  <div className="flex items-center gap-5">
                    <div className="bg-[#0f172a] w-14 h-14 rounded-2xl flex flex-col items-center justify-center text-white shrink-0 group-hover:bg-amber-500 group-hover:text-[#0f172a] transition-colors">
                      <span className="text-[9px] uppercase font-black opacity-70 mb-1">{new Date(shift.date).toLocaleDateString('it-IT', { month: 'short' })}</span>
                      <span className="text-xl font-black">{new Date(shift.date).getDate()}</span>
                    </div>
                    <div>
                      <div className="text-xs font-black text-slate-800 mb-1 flex items-center gap-2 uppercase tracking-wide">
                        {shift.label}
                        <span className={`w-1.5 h-1.5 rounded-full ${shift.label.includes('TV') || shift.label === 'TRASPORTO VALORI' ? 'bg-amber-500' : shift.label === 'RIPOSO' ? 'bg-emerald-500' : 'bg-blue-500'}`}></span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-bold uppercase tracking-widest">
                        {shift.startTime} — {shift.endTime}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <div className="text-lg font-black text-slate-900 tracking-tighter">{formatMinutesToHHMM(shift.durationMinutes)}</div>
                      <div className="text-[9px] text-amber-600 font-black uppercase">Durata</div>
                    </div>
                    <button onClick={() => removeShift(shift.id)} className="p-3 text-slate-200 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                    </button>
                  </div>
                </div>
              ))}
              {filteredShifts.length === 0 && (
                <div className="text-center p-20 bg-white rounded-[2.5rem] border-2 border-dashed border-slate-200 text-slate-400 font-black uppercase text-sm">
                  Nessun servizio registrato
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
