import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Calendar, 
  Users, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown, 
  ChevronUp,   
  CheckCircle, 
  Circle,      
  XCircle, 
  Clock,
  Edit3,
  Trash2,
  CreditCard,
  Banknote,
  Filter,
  AlignJustify,
  Upload,
  Save,
  AlertTriangle,
  Sun,
  Moon,
  Copy,
  History,
  FileText,
  Search,
  Share2,
  UserPlus,
  Clipboard as ClipboardIcon,
  CheckSquare,
  RotateCcw,
  X,
  Database
} from 'lucide-react';

// --- Capacitor Imports ---
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Clipboard } from '@capacitor/clipboard';

// --- Local Storage Key ---
const STORAGE_KEY = 'badminton_coach_v22_fixed';

// --- Helper Functions ---
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2, 5);

const formatDate = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

const toLocalISOString = (date) => {
  const pad = (n) => n.toString().padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const formatDisplayDateTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return dateString;
    const pad = (n) => n.toString().padStart(2, '0');
    return `${date.getFullYear()}/${pad(date.getMonth()+1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const generateTimeSlots = () => {
  const slots = [];
  for (let i = 7; i <= 22; i++) {
    slots.push(`${String(i).padStart(2, '0')}:00`);
    slots.push(`${String(i).padStart(2, '0')}:30`);
  }
  return slots;
};

const timeToMinutes = (t) => {
  if (!t) return 0;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

const generateTimeOptions = () => {
    const options = [];
    for (let i = 6; i <= 23; i++) {
        options.push(`${String(i).padStart(2, '0')}:00`);
        options.push(`${String(i).padStart(2, '0')}:30`);
    }
    return options;
};

const calculateDefaultEndTime = (startTime) => {
    if (!startTime) return "09:00";
    const [h, m] = startTime.split(':').map(Number);
    let newH = h + 1;
    return `${String(newH).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

const calculateDurationInHours = (start, end) => {
    if (!start || !end) return 1;
    const min1 = timeToMinutes(start);
    const min2 = timeToMinutes(end);
    return Math.max(0.5, (min2 - min1) / 60); 
};

const getStartOfWeek = (date) => {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
};

const getMonthGrid = (date) => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const days = [];
  let startPad = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
  for (let i = 0; i < startPad; i++) {
    days.push({ date: new Date(year, month, -startPad + 1 + i), isCurrentMonth: false });
  }
  for (let i = 1; i <= lastDay.getDate(); i++) {
    days.push({ date: new Date(year, month, i), isCurrentMonth: true });
  }
  const remaining = 42 - days.length; 
  for (let i = 1; i <= remaining; i++) {
    days.push({ date: new Date(year, month + 1, i), isCurrentMonth: false });
  }
  return days;
};

// --- Main Component ---
export default function BadmintonCoachApp() {
  const [activeTab, setActiveTab] = useState('schedule');
  const [viewMode, setViewMode] = useState('day'); 
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  const [students, setStudents] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [payments, setPayments] = useState([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [modalType, setModalType] = useState(null); 
  
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [isStudentSelectorOpen, setIsStudentSelectorOpen] = useState(false); 
  const [classModalSearch, setClassModalSearch] = useState(''); 
  
  const [editingStudent, setEditingStudent] = useState(null);
  const [historyStudent, setHistoryStudent] = useState(null);
  const [paymentFilterStudentId, setPaymentFilterStudentId] = useState('all'); 
  
  const fileInputRef = useRef(null);
  
  const [confirmDialog, setConfirmDialog] = useState({
      isOpen: false, title: '', message: '', isLoading: false, onConfirm: null
  });
  
  const [modalState, setModalState] = useState({
      dateStr: '', 
      existingClass: null, 
      startTime: '09:00', 
      endTime: '10:00', 
      classUnits: 1,
      costType: 'fixed',
      attendees: [] 
  });

  // 2. Load & Save
  useEffect(() => {
    const loadData = () => {
        try {
            let storedData = localStorage.getItem(STORAGE_KEY);
            if (!storedData) {
                storedData = localStorage.getItem('badminton_coach_v21_final') || localStorage.getItem('badminton_coach_v20_final');
            }
            if (storedData) {
                const parsedData = JSON.parse(storedData);
                setStudents(parsedData.students || []);
                setSchedules(parsedData.schedules || []);
                setPayments(parsedData.payments || []);
                if (parsedData.config) {
                    if (parsedData.config.isDarkMode !== undefined) setIsDarkMode(parsedData.config.isDarkMode);
                    if (parsedData.config.viewMode) setViewMode(parsedData.config.viewMode);
                }
            }
        } catch (error) { console.error(error); } finally { setIsDataLoaded(true); }
        if (!localStorage.getItem(STORAGE_KEY) && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            setIsDarkMode(true);
        }
    };
    loadData();
  }, []);

  useEffect(() => {
    if (isDarkMode) document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  }, [isDarkMode]);

  useEffect(() => {
      if (isDataLoaded) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ 
              students, schedules, payments, config: { isDarkMode, viewMode }
          }));
      }
  }, [students, schedules, payments, isDataLoaded, isDarkMode, viewMode]);

  useEffect(() => {
    const handlePopState = (event) => {
        if (modalType || confirmDialog.isOpen) {
            setModalType(null);
            setConfirmDialog(prev => ({ ...prev, isOpen: false }));
        }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [modalType, confirmDialog.isOpen]);

  const openModal = (type) => {
      window.history.pushState({ modal: type }, '', '');
      setModalType(type);
      if (type === 'class') {
          setIsStudentSelectorOpen(false);
          setClassModalSearch('');
      }
  };

  const closeModal = () => setModalType(null);

  // 3. Derived State
  const studentStats = useMemo(() => {
      const stats = {};
      schedules.forEach(schedule => {
          if (!schedule.attendees) return;
          schedule.attendees.forEach(attendee => {
              if (attendee.charged > 0) {
                  stats[attendee.studentId] = (stats[attendee.studentId] || 0) + attendee.charged;
              }
          });
      });
      return stats;
  }, [schedules]);

  const dateStr = formatDate(currentDate);
  const dailySchedules = useMemo(() => {
    return schedules.filter(s => s.date === dateStr).sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [schedules, dateStr]);

  const filteredPayments = useMemo(() => {
      if (paymentFilterStudentId === 'all') return payments;
      return payments.filter(p => p.studentId === paymentFilterStudentId);
  }, [payments, paymentFilterStudentId]);

  const filteredStudents = useMemo(() => {
      if (!studentSearchTerm) return students;
      const lower = studentSearchTerm.toLowerCase();
      return students.filter(s => s.name.toLowerCase().includes(lower) || (s.phone && s.phone.includes(lower)));
  }, [students, studentSearchTerm]);

  const openConfirm = (title, message, onConfirm) => {
      setConfirmDialog({ isOpen: true, title, message, isLoading: false, onConfirm });
      window.history.pushState({ modal: 'confirm' }, '', '');
  };
  const closeConfirm = () => setConfirmDialog(prev => ({ ...prev, isOpen: false }));

  // --- Class Modal Logic ---
  const openClassModal = (startTime, existingClass = null, targetDateStr = dateStr) => {
    const initialEndTime = existingClass?.endTime || calculateDefaultEndTime(startTime);
    const initialUnits = existingClass?.totalUnits || existingClass?.classUnits || calculateDurationInHours(startTime, initialEndTime);
    
    setModalState({
        dateStr: targetDateStr,
        existingClass: existingClass,
        startTime: existingClass?.time || startTime,
        endTime: initialEndTime,
        classUnits: initialUnits,
        costType: existingClass?.costType || 'fixed',
        attendees: existingClass ? JSON.parse(JSON.stringify(existingClass.attendees)) : [] 
    });
    openModal('class');
  };

  const handleTimeChange = (field, value) => {
      const newState = { ...modalState, [field]: value };
      let start = newState.startTime;
      let end = newState.endTime;
      if (field === 'startTime') {
         const startMin = timeToMinutes(value);
         const endMin = timeToMinutes(modalState.endTime);
         if (endMin <= startMin) {
             end = calculateDefaultEndTime(value);
             newState.endTime = end;
         }
      }
      if (start && end) {
          const duration = calculateDurationInHours(start, end);
          newState.classUnits = duration; 
      }
      setModalState(newState);
  };

  const handleDateChange = (step) => {
    const newDate = new Date(currentDate);
    if (viewMode === 'day') newDate.setDate(newDate.getDate() + step);
    if (viewMode === 'week') newDate.setDate(newDate.getDate() + step * 7);
    if (viewMode === 'month') newDate.setMonth(newDate.getMonth() + step);
    setCurrentDate(newDate);
  };

  const handleResetDate = () => { setCurrentDate(new Date()); };

  const calculateChargeForStudent = (status, costType, totalUnits, presentCount) => {
      if (status !== 'present') return 0;
      if (costType === 'fixed') return totalUnits;
      if (costType === 'share') return presentCount > 0 ? parseFloat((totalUnits / presentCount).toFixed(2)) : 0;
      return 0;
  };

  const getConsolidatedHistory = (studentId) => {
      const classHistory = schedules
          .filter(s => s.attendees && s.attendees.some(a => a.studentId === studentId))
          .map(s => {
              const attendee = s.attendees.find(a => a.studentId === studentId);
              return { id: s.id, type: 'class', date: s.date + ' ' + s.time, amount: attendee?.charged||0, status: attendee?.status, note: s.notes };
          });
      const paymentHistory = payments
          .filter(p => p.studentId === studentId)
          .map(p => ({ id: p.id, type: 'payment', date: p.date, amount: p.classCount, money: p.amount, note: p.note }));
      return [...classHistory, ...paymentHistory].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  };

  const getHeaderTitle = () => {
    if (viewMode === 'day') return currentDate.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'short' });
    if (viewMode === 'week') {
        const start = getStartOfWeek(currentDate);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        return `${start.getMonth()+1}月${start.getDate()}日 - ${end.getMonth()+1}月${end.getDate()}日`;
    }
    if (viewMode === 'month') return currentDate.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' });
  };

  const handleCopyLastWeek = () => {
      const currentDayStr = formatDate(currentDate);
      const prevWeekDate = new Date(currentDate);
      prevWeekDate.setDate(prevWeekDate.getDate() - 7);
      const prevWeekStr = formatDate(prevWeekDate);
      const sourceSchedules = schedules.filter(s => s.date === prevWeekStr);
      if (sourceSchedules.length === 0) { alert('上周同一天没有课程可复制。'); return; }
      openConfirm('复制课程', `上周 (${prevWeekStr}) 有 ${sourceSchedules.length} 节课。确定要复制到今天吗？`, () => {
          const newSchedules = sourceSchedules.map(s => ({
              ...s, id: generateId(), date: currentDayStr, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
              attendees: s.attendees.map(a => ({ ...a, status: 'scheduled', charged: 0 })) 
          }));
          setSchedules(prev => [...prev, ...newSchedules]);
          closeConfirm();
      });
  };

  // --- Export/Import ---
  const getDataString = () => JSON.stringify({ students, schedules, payments, config: { isDarkMode, viewMode } }, null, 2);
  const getFileName = () => `羽毛球助手备份_${formatDate(new Date())}.json`;

  const handleShareFile = async () => {
      try {
          const fileName = getFileName();
          await Filesystem.writeFile({ path: fileName, data: getDataString(), directory: Directory.Cache, encoding: Encoding.UTF8 });
          const fileUri = await Filesystem.getUri({ directory: Directory.Cache, path: fileName });
          await Share.share({ title: '配置备份', url: fileUri.uri });
          closeModal();
      } catch (e) {
          if (navigator.share) { navigator.share({ text: getDataString(), title: '配置备份' }); closeModal(); } else { alert('分享失败'); }
      }
  };

  const handleCopyConfig = async () => {
      const dataStr = getDataString();
      try { await Clipboard.write({ string: dataStr }); alert('配置已复制到剪贴板！'); closeModal(); } catch (e) {
          const textArea = document.createElement("textarea"); textArea.value = dataStr; textArea.style.position = "fixed"; textArea.style.left = "-9999px";
          document.body.appendChild(textArea); textArea.focus(); textArea.select();
          try { document.execCommand('copy'); alert('配置已复制到剪贴板！'); closeModal(); } catch (err) { alert('复制失败'); }
          document.body.removeChild(textArea);
      }
  };

  const handlePasteImport = async () => {
      try {
          const { type, value } = await Clipboard.read();
          if (!value) { alert('剪贴板为空'); return; }
          importDataLogic(value);
      } catch (e) {
          try { const text = await navigator.clipboard.readText(); if (!text) { alert('剪贴板为空'); return; } importDataLogic(text); } catch (err) { alert('无法读取剪贴板，请手动粘贴到文件导入。'); }
      }
  };

  const handleImportClick = () => fileInputRef.current.click();
  const handleFileChange = (event) => {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => importDataLogic(e.target.result);
      reader.readAsText(file);
      event.target.value = ''; 
  };

  const importDataLogic = (jsonString) => {
      try {
          const importedData = JSON.parse(jsonString);
          if (importedData && typeof importedData === 'object') {
              openConfirm('恢复数据', `确认覆盖当前配置？包含 ${importedData.students?.length || 0} 名学员。`, () => {
                  setStudents(importedData.students || []); setSchedules(importedData.schedules || []); setPayments(importedData.payments || []);
                  if (importedData.config) {
                      if (importedData.config.isDarkMode !== undefined) setIsDarkMode(importedData.config.isDarkMode);
                      if (importedData.config.viewMode) setViewMode(importedData.config.viewMode);
                  }
                  localStorage.setItem(STORAGE_KEY, JSON.stringify(importedData)); closeConfirm(); closeModal();
              });
          } else { alert('数据格式错误'); }
      } catch (error) { alert('数据损坏'); }
  };

  // --- CRUD ---
  const handleSavePayment = (e) => {
      e.preventDefault();
      const form = e.target;
      const newPayment = { id: generateId(), studentId: form.studentId.value, amount: parseFloat(form.amount.value)||0, classCount: parseFloat(form.classCount.value)||0, date: form.date.value, note: form.note.value, createdAt: new Date().toISOString() };
      setPayments(prev => [newPayment, ...prev]);
      setStudents(prev => prev.map(s => s.id === newPayment.studentId ? { ...s, totalClasses: (s.totalClasses || 0) + newPayment.classCount, updatedAt: new Date().toISOString() } : s));
      closeModal();
  };

  const handleDeletePayment = (payment) => openConfirm('删除记录', '确定删除吗？课时将自动扣除。', () => {
      setPayments(prev => prev.filter(p => p.id !== payment.id));
      setStudents(prev => prev.map(s => s.id === payment.studentId ? { ...s, totalClasses: Math.max(0, (s.totalClasses || 0) - payment.classCount), updatedAt: new Date().toISOString() } : s));
      closeConfirm();
  });

  const handleSaveStudent = (e) => {
    e.preventDefault();
    const form = e.target;
    const isNew = !editingStudent;
    const formData = { name: form.name.value, phone: form.phone.value, pricePerClass: parseFloat(form.pricePerClass.value)||0, level: form.level.value, strengths: form.strengths.value, weaknesses: form.weaknesses.value, notes: form.notes.value, updatedAt: new Date().toISOString() };
    if (isNew) {
        const initClass = parseFloat(form.totalClasses.value)||0;
        const newId = generateId();
        setStudents(prev => [{ id: newId, ...formData, totalClasses: initClass, createdAt: new Date().toISOString() }, ...prev]);
        if (initClass > 0) setPayments(prev => [{ id: generateId(), studentId: newId, amount: initClass * formData.pricePerClass, classCount: initClass, date: toLocalISOString(new Date()), note: '初始余额', createdAt: new Date().toISOString() }, ...prev]);
    } else {
        setStudents(prev => prev.map(s => s.id === editingStudent.id ? { ...s, ...formData } : s));
    }
    closeModal(); setEditingStudent(null);
  };

  const handleDeleteStudent = (id) => openConfirm('删除学员', '确定删除吗？', () => { setStudents(prev => prev.filter(s => s.id !== id)); closeConfirm(); });

  // --- Attendee & Class Logic ---
  const handleMarkAllPresent = () => {
      setModalState(prev => ({ ...prev, attendees: prev.attendees.map(a => ({ ...a, status: 'present' })) }));
  };

  const handleAttendeeStatusChange = (index, newStatus) => {
      setModalState(prev => {
          const newAttendees = [...prev.attendees];
          if (newAttendees[index]) {
              newAttendees[index].status = newStatus;
          }
          return { ...prev, attendees: newAttendees };
      });
  };

  const handleRemoveAttendee = (index) => {
      setModalState(prev => ({ ...prev, attendees: prev.attendees.filter((_, i) => i !== index) }));
  };

  const handleSafeSaveClass = (e) => {
      e.preventDefault();
      const form = e.target;
      if (modalState.attendees.length === 0) { alert("请至少选择一名学员"); return; }

      const prepareSaveData = () => {
          const presentCount = modalState.attendees.filter(a => a.status === 'present').length;
          return {
            date: modalState.dateStr || dateStr, 
            time: modalState.startTime, 
            endTime: modalState.endTime,
            totalUnits: parseFloat(modalState.classUnits)||1, 
            costType: modalState.costType,
            notes: form.notes.value, 
            updatedAt: new Date().toISOString(),
            attendees: modalState.attendees.map(a => ({ ...a, charged: calculateChargeForStudent(a.status, modalState.costType, parseFloat(modalState.classUnits)||1, presentCount) }))
          };
      };

      const executeSave = () => {
          const classData = prepareSaveData();
          setSchedules(prev => modalState.existingClass ? prev.map(s => s.id === modalState.existingClass.id ? { ...s, ...classData } : s) : [...prev, { id: generateId(), ...classData, createdAt: new Date().toISOString() }]);
          closeModal();
          closeConfirm(); // --- 修复点：确保关闭确认框 ---
      };

      const newStartMin = timeToMinutes(modalState.startTime);
      const newEndMin = timeToMinutes(modalState.endTime);
      const checkDate = modalState.dateStr || dateStr;
      const hasConflict = schedules.some(s => {
          if (s.date !== checkDate) return false;
          if (modalState.existingClass && s.id === modalState.existingClass.id) return false; 
          const sStart = timeToMinutes(s.time);
          const sEnd = timeToMinutes(s.endTime || calculateDefaultEndTime(s.time));
          return (newStartMin < sEnd && newEndMin > sStart);
      });

      if (hasConflict) {
          openConfirm('时间冲突', '该时段已有课程安排，确定要继续添加吗？', executeSave);
      } else {
          executeSave();
      }
  };

  const handleDeleteClass = () => openConfirm('删除课程', '确定删除吗？', () => { setSchedules(prev => prev.filter(s => s.id !== modalState.existingClass.id)); closeConfirm(); closeModal(); });

  // --- Calculation ---
  const currentTotalUnits = parseFloat(modalState.classUnits) || 0;
  const currentPresentCount = (modalState.attendees || []).filter(a => a.status === 'present').length;
  const currentPerPerson = modalState.costType === 'fixed' 
      ? currentTotalUnits 
      : (currentPresentCount > 0 ? (currentTotalUnits / currentPresentCount) : 0);

  // --- Render ---
  const renderDayView = () => (
    <div className="pb-4">
        <div className="px-4 py-2 flex justify-end"><button onClick={handleCopyLastWeek} className="flex items-center text-xs text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 px-3 py-1.5 rounded-full font-bold hover:bg-blue-100 dark:hover:bg-blue-900/40"><Copy size={12} className="mr-1" /> 复制上周安排</button></div>
        <div className="relative mt-0">
            {generateTimeSlots().map(slotTime => {
                const activeClass = dailySchedules.find(s => {
                    const start = timeToMinutes(s.time); const end = timeToMinutes(s.endTime || calculateDefaultEndTime(s.time)); const slotMin = timeToMinutes(slotTime);
                    return slotMin >= start && slotMin < end;
                });
                const isStart = activeClass?.time === slotTime;
                
                const getClassColorClass = (schedule) => {
                    if (!schedule.attendees || schedule.attendees.length === 0) return 'bg-gray-100 border-gray-200 text-gray-600 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-400';
                    const total = schedule.attendees.length;
                    const present = schedule.attendees.filter(a => a.status === 'present').length;
                    const scheduled = schedule.attendees.filter(a => a.status === 'scheduled').length;
                    if (present === total) return 'bg-green-100 border-green-300 text-green-800 dark:bg-green-900/30 dark:border-green-800 dark:text-green-300';
                    if (present > 0) return 'bg-orange-100 border-orange-300 text-orange-800 dark:bg-orange-900/30 dark:border-orange-800 dark:text-orange-300';
                    if (scheduled === total) return 'bg-blue-50 border-blue-200 text-blue-800 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300';
                    return 'bg-gray-100 border-gray-300 text-gray-600 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-400';
                };

                const statusClass = activeClass ? getClassColorClass(activeClass) : '';
                const borderClass = activeClass ? `border-x-2 ${statusClass} ${isStart ? 'border-t-2 rounded-t-xl' : 'border-t-0'}` : 'border-b border-gray-100 dark:border-gray-800';
                
                return (
                    <div key={slotTime} onClick={() => openClassModal(isStart || !activeClass ? slotTime : activeClass.time, activeClass)} className={`flex min-h-[60px] ${!activeClass?'hover:bg-gray-50 dark:hover:bg-gray-800/50':''}`}>
                        <div className="w-14 text-gray-400 dark:text-gray-500 text-xs font-medium py-3 pr-2 text-right border-r border-gray-100 dark:border-gray-700 flex-shrink-0 relative"><span className="-translate-y-1/2 block transform">{slotTime}</span></div>
                        <div className={`flex-1 relative ${activeClass?'p-0':'p-1'} ${!activeClass?'border-b border-gray-100 dark:border-gray-800':''}`}>
                            {activeClass ? (
                                <div className={`w-full h-full px-2 py-2 relative z-10 ${borderClass} ${(!isStart && (timeToMinutes(activeClass.endTime||calculateDefaultEndTime(activeClass.time))-timeToMinutes(slotTime)<=30)) ? 'border-b-2 rounded-b-xl mb-1' : ''}`}>
                                    {isStart && (
                                        <div>
                                            <div className="font-bold text-sm flex flex-wrap gap-1">
                                                {(activeClass.attendees || []).map(a => { const s = students.find(s=>s.id===a.studentId); return <span key={a.studentId} className="mr-1 inline-flex items-center bg-white/50 dark:bg-black/30 px-1.5 py-0.5 rounded text-xs"><span className={`w-1.5 h-1.5 rounded-full mr-1 ${a.status==='present'?'bg-green-500':(a.status==='absent'?'bg-red-500':(a.status==='leave'?'bg-yellow-500':'bg-blue-400'))}`}></span>{s?s.name:'未知'}</span> })}
                                            </div>
                                            <div className="text-xs opacity-75 mt-0.5 flex items-center"><Clock size={10} className="mr-1"/>{activeClass.time} - {activeClass.endTime}</div>
                                        </div>
                                    )}
                                </div>
                            ) : <div className="h-full flex items-center pl-2 opacity-0 hover:opacity-100"><div className="bg-blue-50 dark:bg-blue-900/30 text-blue-400 dark:text-blue-300 rounded px-2 py-1 text-xs flex items-center"><Plus size={12} className="mr-1"/> 排课</div></div>}
                        </div>
                    </div>
                );
            })}
        </div>
    </div>
  );

  const renderWeekView = () => {
    const start = getStartOfWeek(currentDate);
    const weekDays = Array.from({length:7},(_,i)=>{const d=new Date(getStartOfWeek(currentDate));d.setDate(d.getDate()+i);return d});
    return (
        <div className="p-3 space-y-3">
            {weekDays.map(d => {
                const dStr = formatDate(d);
                const daySchedules = schedules.filter(s => s.date === dStr).sort((a,b) => timeToMinutes(a.time) - timeToMinutes(b.time));
                return (
                    <div key={dStr} className={`bg-white dark:bg-gray-800 rounded-xl border shadow-sm ${dStr===formatDate(new Date())?'border-blue-300 dark:border-blue-600 shadow-blue-100 dark:shadow-none':'border-gray-200 dark:border-gray-700'}`}>
                         <div className="p-2 px-3 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center" onClick={()=>{setCurrentDate(d);setViewMode('day')}}>
                            <div className="font-bold text-gray-700 dark:text-gray-200">{d.toLocaleDateString('zh-CN',{weekday:'short'})}<span className="text-xs font-normal text-gray-500 dark:text-gray-400 ml-1">{d.getMonth()+1}/{d.getDate()}</span></div>
                            <div className="text-xs text-gray-400 dark:text-gray-500">{daySchedules.length} 节课</div>
                         </div>
                         <div className="p-2 space-y-2">
                            {daySchedules.map(s => {
                                const total = s.attendees.length;
                                const present = s.attendees.filter(a => a.status === 'present').length;
                                const scheduled = s.attendees.filter(a => a.status === 'scheduled').length;
                                let colorClass = 'bg-gray-50 dark:bg-gray-700/30 border-gray-100 dark:border-gray-700';
                                if (present === total && total > 0) colorClass = 'bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800';
                                else if (present > 0) colorClass = 'bg-orange-50 border-orange-200 dark:bg-orange-900/20 dark:border-orange-800';
                                else if (scheduled === total && total > 0) colorClass = 'bg-blue-50 border-blue-200 dark:bg-blue-900/20 dark:border-blue-800';
                                return (
                                    <div key={s.id} onClick={()=>openClassModal(s.time,s,dStr)} className={`flex items-center justify-between text-sm p-2 rounded border cursor-pointer ${colorClass}`}>
                                        <div className="flex items-center gap-2"><span className="font-mono text-xs font-bold opacity-80 bg-white/50 dark:bg-black/20 px-1 rounded">{s.time}</span><span className="truncate max-w-[100px] font-bold">{(s.attendees || []).length}名学员</span></div>
                                        <span className="text-xs opacity-70">{s.totalUnits}课时</span>
                                    </div>
                                );
                            })}
                            {daySchedules.length === 0 && <div className="text-center py-2 text-gray-300 dark:text-gray-600 text-xs">无课程</div>}
                         </div>
                    </div>
                );
            })}
        </div>
    );
  };

  const renderMonthView = () => {
    const grid = getMonthGrid(currentDate);
    return (
        <div className="p-2">
            <div className="grid grid-cols-7 mb-2">{['一', '二', '三', '四', '五', '六', '日'].map(d => <div key={d} className="text-center text-xs text-gray-400 dark:text-gray-500 font-bold py-2">{d}</div>)}</div>
            <div className="grid grid-cols-7 gap-1 auto-rows-fr">
                {grid.map((cell, idx) => {
                    const dStr = formatDate(cell.date);
                    const daySchedules = schedules.filter(s => s.date === dStr);
                    const isToday = dStr === formatDate(new Date());
                    return (
                        <div key={idx} onClick={() => { setCurrentDate(cell.date); setViewMode('day'); }} className={`aspect-square rounded-lg flex flex-col items-center justify-start pt-2 cursor-pointer relative border ${cell.isCurrentMonth ? 'bg-white dark:bg-gray-800 dark:border-gray-700 border-gray-100' : 'bg-gray-50 dark:bg-gray-900 border-transparent text-gray-300 dark:text-gray-700'} ${isToday ? 'ring-2 ring-blue-400 z-10' : ''}`}>
                            <span className={`text-sm font-medium ${cell.isCurrentMonth ? 'text-gray-700 dark:text-gray-200' : ''}`}>{cell.date.getDate()}</span>
                            <div className="flex gap-0.5 mt-1 flex-wrap justify-center px-1 w-full">
                                {daySchedules.slice(0, 4).map(s => {
                                    const total = s.attendees.length;
                                    const present = s.attendees.filter(a => a.status === 'present').length;
                                    const scheduled = s.attendees.filter(a => a.status === 'scheduled').length;
                                    let dotColor = 'bg-gray-400';
                                    if (present === total && total > 0) dotColor = 'bg-green-500';
                                    else if (present > 0) dotColor = 'bg-orange-500';
                                    else if (scheduled === total && total > 0) dotColor = 'bg-blue-500';
                                    return <div key={s.id} className={`w-1.5 h-1.5 rounded-full ${dotColor}`}></div>
                                })}
                                {daySchedules.length > 4 && <div className="text-[8px] leading-none text-gray-400 dark:text-gray-600 font-bold">+</div>}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
  };

  return (
    <div className={`flex flex-col h-screen font-sans ${isDarkMode ? 'dark bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-900'} w-full max-w-full overflow-hidden border-x border-gray-200 dark:border-gray-800 relative select-none`}>
      <header className="bg-blue-600 text-white p-4 pb-2 shadow-md z-30 flex flex-col gap-3 dark:bg-gray-800 dark:border-b dark:border-gray-700 pt-safe-top sticky top-0">
        <div className="flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wide flex items-center gap-2">{activeTab === 'schedule' ? '课时安排' : (activeTab === 'students' ? '学员管理' : '缴费记录')}</h1>
          <div className="flex gap-3">
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-full hover:bg-blue-700 dark:hover:bg-gray-700">{isDarkMode ? <Sun size={20} /> : <Moon size={20} />}</button>
            <div className="relative">
                <button onClick={() => openModal('menu')} className="p-2 rounded-full hover:bg-blue-700 dark:hover:bg-gray-700"><Save size={20} /></button>
                {modalType === 'menu' && <div className="fixed inset-0 z-40 bg-black/10" onClick={closeModal} />}
                {modalType === 'menu' && (
                    <div className="absolute right-0 top-10 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-xl shadow-xl p-2 w-48 z-50 border border-gray-100 dark:border-gray-700 animate-in fade-in zoom-in-95 origin-top-right">
                        <button onClick={handleShareFile} className="w-full text-left px-3 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg text-sm flex items-center gap-2"><Share2 size={16} /> 分享配置</button>
                        <button onClick={handleCopyConfig} className="w-full text-left px-3 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg text-sm flex items-center gap-2"><Copy size={16} /> 复制配置</button>
                        <div className="h-px bg-gray-200 dark:bg-gray-700 my-1"></div>
                        <button onClick={handlePasteImport} className="w-full text-left px-3 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg text-sm flex items-center gap-2 text-blue-600 dark:text-blue-400"><ClipboardIcon size={16} /> 剪切板导入</button>
                        <button onClick={handleImportClick} className="w-full text-left px-3 py-3 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg text-sm flex items-center gap-2 text-blue-600 dark:text-blue-400"><Upload size={16} /> 文件导入</button>
                        <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleFileChange} />
                    </div>
                )}
            </div>
            {activeTab === 'students' && <button onClick={(e) => { e.stopPropagation(); setEditingStudent(null); openModal('student'); }} className="bg-white text-blue-600 dark:bg-gray-700 dark:text-blue-400 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 shadow-sm transition-all active:scale-95"><Plus size={20} /></button>}
            {activeTab === 'payments' && <button onClick={(e) => { e.stopPropagation(); setPaymentFilterStudentId('all'); openModal('payment'); }} className="bg-white text-blue-600 dark:bg-gray-700 dark:text-blue-400 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 shadow-sm transition-all active:scale-95"><Plus size={20} /></button>}
          </div>
        </div>
        {activeTab === 'schedule' && (
            <div className="flex justify-between items-center bg-blue-700/50 dark:bg-gray-700/50 p-1 rounded-xl mb-1">
                <div className="flex items-center space-x-1 w-full justify-between">
                    <button onClick={() => handleDateChange(-1)} className="p-2 hover:bg-blue-600 dark:hover:bg-gray-600 rounded text-white/80 hover:text-white flex-shrink-0"><ChevronLeft size={20} /></button>
                    <div className="flex items-center justify-center flex-1 cursor-pointer hover:bg-blue-600/50 rounded px-2 transition-colors" onClick={handleResetDate}>
                        <span className="font-medium text-sm text-center select-none text-white mr-2">{getHeaderTitle()}</span>
                        <RotateCcw size={14} className="text-blue-200" />
                    </div>
                    <button onClick={() => handleDateChange(1)} className="p-2 hover:bg-blue-600 dark:hover:bg-gray-600 rounded text-white/80 hover:text-white flex-shrink-0"><ChevronRight size={20} /></button>
                </div>
                <div className="flex bg-blue-800 dark:bg-gray-900 rounded-lg p-0.5 ml-2 flex-shrink-0">
                    {['day', 'week', 'month'].map(mode => <button key={mode} onClick={() => setViewMode(mode)} className={`px-2 py-1 rounded-md text-xs font-bold transition-all ${viewMode === mode ? 'bg-white text-blue-800 dark:bg-gray-700 dark:text-gray-200 shadow-sm' : 'text-blue-200 hover:text-white'}`}>{{day: '日', week: '周', month: '月'}[mode]}</button>)}
                </div>
            </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto bg-white dark:bg-gray-900 relative pb-4">
        {activeTab === 'schedule' && (
            <>
                {viewMode === 'day' && renderDayView()}
                {viewMode === 'week' && renderWeekView()}
                {viewMode === 'month' && renderMonthView()}
            </>
        )}
        {activeTab === 'students' && (
          <div className="p-4 space-y-4">
            <div className="bg-white dark:bg-gray-800 p-2 rounded-xl border border-gray-200 dark:border-gray-700 flex items-center sticky top-0 z-10 shadow-sm"><Search size={18} className="text-gray-400 ml-2" /><input className="flex-1 ml-2 bg-transparent outline-none text-sm dark:text-white" placeholder="搜索学员姓名或电话..." value={studentSearchTerm} onChange={(e) => setStudentSearchTerm(e.target.value)} />{studentSearchTerm && <button onClick={() => setStudentSearchTerm('')} className="p-1"><XCircle size={14} className="text-gray-400"/></button>}</div>
            <div className="grid grid-cols-2 gap-3 mb-2">
                <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-xl border border-blue-100 dark:border-blue-800"><div className="text-blue-500 dark:text-blue-400 text-xs font-bold uppercase">学员数</div><div className="text-2xl font-bold text-blue-800 dark:text-blue-200">{filteredStudents.length}</div></div>
                <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-xl border border-green-100 dark:border-green-800"><div className="text-green-500 dark:text-green-400 text-xs font-bold uppercase">总剩余课时</div><div className="text-2xl font-bold text-green-800 dark:text-green-200">{filteredStudents.reduce((acc, s) => acc + (s.totalClasses - (studentStats[s.id]||0)), 0).toFixed(2)}</div></div>
            </div>
            {filteredStudents.map(student => { const used = studentStats[student.id] || 0; const remaining = student.totalClasses - used; return (
                <div key={student.id} className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border p-4 active:shadow-md transition-shadow ${remaining<0?'border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-900/10':'border-gray-200 dark:border-gray-700'}`}>
                  <div className="flex justify-between items-start mb-2"><div className="flex items-center"><div className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-300 font-bold mr-3">{student.name.charAt(0)}</div><div><h3 className="font-bold text-lg text-gray-800 dark:text-gray-100">{student.name}</h3><p className="text-xs text-gray-500 dark:text-gray-400 flex items-center">{student.level || '初级'} • {student.phone}</p></div></div><div className="flex gap-1"><button onClick={(e) => { e.stopPropagation(); setHistoryStudent(student); openModal('history'); }} className="text-gray-400 dark:text-gray-500 hover:text-purple-600 dark:hover:text-purple-400 p-2 rounded hover:bg-purple-50 dark:hover:bg-purple-900/30"><History size={18} /></button><button onClick={(e) => { e.stopPropagation(); setEditingStudent(student); openModal('student'); }} className="text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-700"><Edit3 size={18} /></button><button onClick={(e) => { e.stopPropagation(); handleDeleteStudent(student.id); }} className="text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 p-2 rounded hover:bg-red-50 dark:hover:bg-red-900/30"><Trash2 size={18} /></button></div></div>
                  <div className="grid grid-cols-3 gap-2 py-3 border-t border-gray-50 dark:border-gray-700 mt-2"><div className="text-center border-r border-gray-100 dark:border-gray-700"><div className="text-xs text-gray-400 dark:text-gray-500">已上课时</div><div className="font-semibold text-gray-700 dark:text-gray-200">{used.toFixed(2)}</div></div><div className="text-center border-r border-gray-100 dark:border-gray-700"><div className="text-xs text-gray-400 dark:text-gray-500">剩余课时</div><div className={`font-semibold ${remaining<0?'text-red-600 font-bold':(remaining<=2?'text-yellow-600 dark:text-yellow-400':'text-green-600 dark:text-green-400')}`}>{remaining.toFixed(2)}</div>{remaining<0 && <div className="text-[10px] text-red-600 font-bold animate-pulse">已欠费</div>}</div><div className="text-center"><div className="text-xs text-gray-400 dark:text-gray-500">剩余金额</div><div className={`font-semibold ${remaining<0?'text-red-600':'text-gray-700 dark:text-gray-200'}`}>¥{(remaining*student.pricePerClass).toLocaleString()}</div></div></div>
                </div>
            )})}
          </div>
        )}
        {activeTab === 'payments' && (
            <div className="p-4 space-y-4">
                <div className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 mb-4 sticky top-0 z-10"><div className="flex items-center space-x-2"><Filter size={16} className="text-gray-400 dark:text-gray-500" /><select value={paymentFilterStudentId} onChange={(e) => setPaymentFilterStudentId(e.target.value)} className="w-full text-sm text-gray-700 dark:text-gray-200 bg-transparent border-none focus:ring-0 cursor-pointer outline-none"><option value="all" className="dark:bg-gray-800">所有学员的记录</option>{students.map(s => <option key={s.id} value={s.id} className="dark:bg-gray-800">{s.name}</option>)}</select></div></div>
                {filteredPayments.map(p => {
                    const isInitial = p.note === '初始余额';
                    return (
                        <div key={p.id} className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border p-4 flex justify-between items-center ${isInitial ? 'border-amber-200 bg-amber-50 dark:bg-amber-900/10 dark:border-amber-900/50' : 'border-gray-200 dark:border-gray-700'}`}>
                            <div>
                                <div className="flex items-center gap-2"><span className="font-bold text-gray-800 dark:text-gray-200 text-lg">{students.find(s=>s.id===p.studentId)?.name}</span><span className={`text-xs px-2 py-0.5 rounded-full font-bold ${isInitial ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400' : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'}`}>+{p.classCount}课时</span></div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex items-center"><Calendar size={12} className="mr-1"/> {formatDisplayDateTime(p.date)}{p.note && <span className="ml-2 border-l border-gray-300 dark:border-gray-600 pl-2">{p.note}</span>}</div>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                                <div className={`font-bold flex items-center ${isInitial ? 'text-amber-600 dark:text-amber-500' : 'text-blue-600 dark:text-blue-400'}`}><span className="text-xs mr-0.5">¥</span>{p.amount}</div>
                                {!isInitial && <button onClick={() => handleDeletePayment(p)} className="text-gray-300 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400"><Trash2 size={16} /></button>}
                                {isInitial && <div className="text-[10px] text-amber-400 dark:text-amber-600 flex items-center"><Database size={10} className="mr-1"/>初始</div>}
                            </div>
                        </div>
                    )
                })}
            </div>
        )}
      </main>

      {/* 底部导航栏 (Fixed at bottom) */}
      <nav className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex justify-around py-3 pb-safe-bottom shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-20 w-full flex-shrink-0">
        <button onClick={() => setActiveTab('schedule')} className={`flex flex-col items-center space-y-1 ${activeTab === 'schedule' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}><Calendar size={24} strokeWidth={activeTab === 'schedule' ? 2.5 : 2} /><span className="text-xs font-medium">日程安排</span></button>
        <button onClick={() => setActiveTab('students')} className={`flex flex-col items-center space-y-1 ${activeTab === 'students' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}><Users size={24} strokeWidth={activeTab === 'students' ? 2.5 : 2} /><span className="text-xs font-medium">学员统计</span></button>
        <button onClick={() => setActiveTab('payments')} className={`flex flex-col items-center space-y-1 ${activeTab === 'payments' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}><CreditCard size={24} strokeWidth={activeTab === 'payments' ? 2.5 : 2} /><span className="text-xs font-medium">缴费记录</span></button>
      </nav>

      {/* MODALS */}
      {/* 1. History Modal */}
      {modalType === 'history' && historyStudent && (
        <div className="fixed inset-0 bg-black/50 z-[80] flex items-end sm:items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"><div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-md overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-300 h-[80vh] flex flex-col"><div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center flex-shrink-0"><div><h2 className="font-bold text-lg text-gray-800 dark:text-gray-100">{historyStudent.name} - 历史记录</h2><p className="text-xs text-gray-500 dark:text-gray-400">剩余: {(historyStudent.totalClasses - (studentStats[historyStudent.id] || 0)).toFixed(2)} 课时</p></div><button onClick={closeModal}><XCircle className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white" /></button></div><div className="p-0 overflow-y-auto flex-1 pb-10 bg-gray-50 dark:bg-gray-900">{getConsolidatedHistory(historyStudent.id).map(item => <div key={item.id} className="p-4 flex gap-3 items-start bg-white dark:bg-gray-800 border-b border-gray-100 dark:border-gray-800"><div className={`mt-1 p-2 rounded-full flex-shrink-0 ${item.type === 'class' ? 'bg-blue-50 text-blue-500 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-green-50 text-green-500 dark:bg-green-900/30 dark:text-green-400'}`}>{item.type === 'class' ? <Clock size={16}/> : <Banknote size={16}/>}</div><div className="flex-1 min-w-0"><div className="flex justify-between"><p className="font-bold text-gray-800 dark:text-gray-200 text-sm">{item.type === 'class' ? '上课打卡' : '充值缴费'}</p><span className={`font-mono font-bold text-sm ${item.type === 'class' ? 'text-red-500' : 'text-green-600'}`}>{item.type === 'class' ? '-' : '+'}{item.amount} 课时</span></div><p className="text-xs text-gray-400 mt-1">{formatDisplayDateTime(item.date)}</p>{item.note && <p className="text-xs text-gray-600 dark:text-gray-400 mt-1 bg-gray-50 dark:bg-gray-700 p-1 rounded px-2 inline-block">{item.note}</p>}</div></div>)}</div></div></div>
      )}

      {/* 2. Class Modal */}
      {modalType === 'class' && (
        <div className="fixed inset-0 bg-black/50 z-[80] flex items-end sm:items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"><div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-sm overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-300 max-h-[85vh] flex flex-col"><div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center flex-shrink-0"><div><h2 className="font-bold text-lg text-gray-800 dark:text-gray-100">{modalState.existingClass ? '编辑课程' : '新增排课'}</h2><p className="text-xs text-gray-500 dark:text-gray-400">{modalState.dateStr}</p></div><button onClick={closeModal}><XCircle className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white" /></button></div><form onSubmit={handleSafeSaveClass} className="p-4 space-y-4 overflow-y-auto flex-1"><div className="grid grid-cols-2 gap-3"><div><label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 mb-1">开始时间</label><select value={modalState.startTime} onChange={(e) => handleTimeChange('startTime', e.target.value)} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm font-mono text-center outline-none bg-white dark:bg-gray-700 dark:text-white">{generateTimeOptions().map(t => <option key={`start-${t}`} value={t}>{t}</option>)}</select></div><div><label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 mb-1">结束时间</label><select value={modalState.endTime} onChange={(e) => handleTimeChange('endTime', e.target.value)} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm font-mono text-center outline-none bg-white dark:bg-gray-700 dark:text-white">{generateTimeOptions().map(t => <option key={`end-${t}`} value={t}>{t}</option>)}</select></div></div>
        
        {/* --- v19 核心重构：单列表学员管理 --- */}
        <div className="border-t border-b border-dashed border-gray-200 dark:border-gray-700 py-3">
            <div className="flex justify-between items-center mb-2 select-none">
                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400">上课名单 ({(modalState.attendees || []).length})</label>
                <div className="flex items-center gap-2">
                    {(modalState.attendees || []).length > 0 && <button type="button" onClick={handleMarkAllPresent} className="text-[10px] bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-300 px-2 py-1 rounded font-bold hover:bg-green-100 flex items-center"><CheckSquare size={12} className="mr-1"/> 一键全到</button>}
                    <div onClick={() => setIsStudentSelectorOpen(!isStudentSelectorOpen)} className="text-blue-600 text-xs font-bold cursor-pointer flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 px-2 py-1 rounded hover:bg-blue-100">
                        {isStudentSelectorOpen ? '收起添加' : '添加学员'}
                        {isStudentSelectorOpen ? <ChevronUp size={14} /> : <Plus size={14} />}
                    </div>
                </div>
            </div>

            {/* 1. 添加学员区域 (可折叠) */}
            {isStudentSelectorOpen && (
                <div className="mb-3 bg-gray-50 dark:bg-gray-800/50 rounded-lg p-2 border border-gray-100 dark:border-gray-700 animate-in slide-in-from-top-2 duration-200">
                    <div className="flex gap-2 mb-2">
                        <div className="relative flex-1"><Search size={12} className="absolute left-2 top-2 text-gray-400"/><input className="w-full bg-white dark:bg-gray-700 rounded-full pl-7 pr-2 py-1 text-xs outline-none dark:text-white border border-gray-200 dark:border-gray-600" placeholder="搜索学员..." onClick={(e) => e.stopPropagation()} value={classModalSearch} onChange={(e) => setClassModalSearch(e.target.value)}/></div>
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1">
                        {students.filter(s => s.name.toLowerCase().includes(classModalSearch.toLowerCase())).filter(s => !(modalState.attendees || []).some(a => a.studentId === s.id)).map(s => (
                            <div key={s.id} onClick={() => { setModalState(prev => ({...prev, attendees: [...prev.attendees, {studentId: s.id, status: 'scheduled', charged: 0}]})); }} className="flex items-center justify-between p-2 rounded cursor-pointer hover:bg-white dark:hover:bg-gray-700 border border-transparent hover:border-blue-200 transition-colors">
                                <span className="text-xs font-bold text-gray-700 dark:text-gray-300">{s.name}</span>
                                <Plus size={14} className="text-blue-500"/>
                            </div>
                        ))}
                        {students.length === 0 && <div className="text-center text-[10px] text-gray-400 py-2">无学员数据</div>}
                    </div>
                </div>
            )}
            
            {/* 2. 考勤/已选列表 (始终显示) */}
            {(modalState.attendees || []).length > 0 ? (
                <div className="max-h-48 overflow-y-auto space-y-2">
                    {modalState.attendees.map((attendee, index) => {
                        const student = students.find(s => s.id === attendee.studentId);
                        if (!student) return null;
                        return (
                            <div key={attendee.studentId} className="flex items-center justify-between bg-white dark:bg-gray-700 p-1.5 rounded border border-gray-100 dark:border-gray-600 shadow-sm">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-xs font-bold text-gray-700 dark:text-gray-200 truncate w-16">{student.name}</span>
                                </div>
                                <div className="flex gap-1 flex-1 justify-end">
                                    {['scheduled','present','leave','absent'].map(status => (
                                        <button key={status} type="button" onClick={() => handleAttendeeStatusChange(index, status)} className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${attendee.status === status ? (status==='present'?'bg-green-500 text-white':(status==='leave'?'bg-yellow-500 text-white':(status==='absent'?'bg-red-500 text-white':'bg-blue-500 text-white'))) : 'bg-gray-100 dark:bg-gray-600 text-gray-400'}`}>{{scheduled:'待',present:'到',leave:'假',absent:'缺'}[status]}</button>
                                    ))}
                                    <button type="button" onClick={() => handleRemoveAttendee(index)} className="w-6 h-6 flex items-center justify-center text-gray-300 hover:text-red-500 ml-1"><X size={14}/></button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                !isStudentSelectorOpen && <div onClick={() => setIsStudentSelectorOpen(true)} className="text-center py-4 bg-gray-50 dark:bg-gray-900 border border-dashed border-gray-200 dark:border-gray-700 rounded-lg text-gray-400 text-xs cursor-pointer hover:bg-gray-100 transition-colors">点击添加学员...</div>
            )}
        </div>
        
        <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border border-blue-100 dark:border-blue-800 mt-3"><div className="flex justify-between items-center mb-2"><label className="text-xs font-bold text-blue-600 dark:text-blue-400">扣费模式</label><div className="flex bg-white dark:bg-gray-700 rounded p-0.5"><button type="button" onClick={() => setModalState({...modalState, costType: 'fixed'})} className={`px-2 py-0.5 text-[10px] rounded ${modalState.costType === 'fixed' ? 'bg-blue-500 text-white' : 'text-gray-500'}`}>每人固定</button><button type="button" onClick={() => setModalState({...modalState, costType: 'share'})} className={`px-2 py-0.5 text-[10px] rounded ${modalState.costType === 'share' ? 'bg-blue-500 text-white' : 'text-gray-500'}`}>总共均摊</button></div></div><div className="flex items-center gap-2 mb-2"><label className="text-xs text-gray-600 dark:text-gray-300 whitespace-nowrap">{modalState.costType === 'fixed' ? '每人扣除' : '本节课总扣除'} (课时):</label><input name="classUnits" type="number" step="0.5" value={modalState.classUnits} onChange={(e) => setModalState({...modalState, classUnits: e.target.value})} className="w-full border-b-2 border-blue-400 bg-transparent text-center font-bold text-blue-700 dark:text-blue-300 outline-none text-sm" /></div>
        <div className="bg-white/50 dark:bg-black/20 p-2 rounded text-xs text-gray-600 dark:text-gray-300 flex items-center justify-between"><span className="flex items-center gap-1"><FileText size={12}/> {modalState.costType==='fixed'?'固定模式':'均摊模式'}</span><span className="font-bold">实到 {(modalState.attendees || []).filter(a => a.status === 'present').length} 人，每人扣: <span className="text-blue-600 dark:text-blue-400 text-sm">{(modalState.costType === 'fixed' ? (parseFloat(modalState.classUnits) || 0) : ((modalState.attendees || []).filter(a => a.status === 'present').length > 0 ? ((parseFloat(modalState.classUnits) || 0) / (modalState.attendees || []).filter(a => a.status === 'present').length) : 0)).toFixed(2)}</span> 课时</span></div>
        </div><div><input name="notes" defaultValue={modalState.existingClass?.notes} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" placeholder="课程备注..." /></div><div className="flex gap-3 pt-2">{modalState.existingClass && <button type="button" onClick={handleDeleteClass} className="flex-1 py-2.5 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-300 rounded-lg text-sm font-bold hover:bg-red-200 dark:hover:bg-red-900/50">删除</button>}<button type="submit" className="flex-[2] py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-none disabled:opacity-50">保存</button></div></form></div></div>
      )}

      {/* 4. Student Modal */}
      {modalType === 'student' && (<div className="fixed inset-0 bg-black/50 z-[80] flex items-end sm:items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"><div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-sm overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-300"><div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center"><h2 className="font-bold text-lg text-gray-800 dark:text-gray-100">{editingStudent ? '编辑学员' : '添加新学员'}</h2><button onClick={closeModal}><XCircle className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white" /></button></div><form onSubmit={handleSaveStudent} className="p-4 space-y-3 overflow-y-auto max-h-[70vh]"><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">姓名</label><input name="name" required defaultValue={editingStudent?.name} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" /></div><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">电话</label><input name="phone" defaultValue={editingStudent?.phone} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" /></div></div><div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border border-blue-100 dark:border-blue-800 space-y-3"><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">{editingStudent ? '总购买课时 (只读)' : '初始课时'}</label><input name="totalClasses" type="number" step="0.5" required={!editingStudent} defaultValue={editingStudent?.totalClasses} disabled={!!editingStudent} placeholder="0" className={`w-full border border-blue-200 dark:border-blue-800 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none font-bold text-blue-800 dark:text-blue-200 ${editingStudent ? 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed' : 'dark:bg-gray-700'}`} /></div><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">单节课价格 (¥)</label><input name="pricePerClass" type="number" required defaultValue={editingStudent?.pricePerClass} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" /></div></div></div><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">学员水平</label><select name="level" defaultValue={editingStudent?.level || '初学'} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white"><option value="初学">初学 (入门阶段)</option><option value="中级">中级 (动作定型)</option><option value="高级">高级 (战术训练)</option><option value="校队">校队/专业</option></select></div><div className="grid grid-cols-1 gap-3"><div><label className="block text-xs font-bold text-green-600 dark:text-green-400 mb-1">擅长技术</label><textarea name="strengths" rows="1" defaultValue={editingStudent?.strengths} className="w-full border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 rounded-lg p-2 text-sm focus:ring-2 focus:ring-green-500 outline-none dark:text-white" /></div><div><label className="block text-xs font-bold text-red-500 dark:text-red-400 mb-1">待改进/弱点</label><textarea name="weaknesses" rows="1" defaultValue={editingStudent?.weaknesses} className="w-full border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 rounded-lg p-2 text-sm focus:ring-2 focus:ring-red-500 outline-none dark:text-white" /></div></div><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">备注</label><textarea name="notes" rows="1" defaultValue={editingStudent?.notes} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" /></div><div className="flex gap-3 pt-2"><button type="submit" className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-none">{editingStudent ? '保存信息' : '添加学员'}</button></div></form></div></div>)}

      {/* 5. Payment Modal */}
      {modalType === 'payment' && (<div className="fixed inset-0 bg-black/50 z-[80] flex items-end sm:items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200"><div className="bg-white rounded-xl w-full max-w-sm overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-300"><div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center"><h2 className="font-bold text-lg text-gray-800 dark:text-gray-100">添加缴费/充值记录</h2><button onClick={closeModal}><XCircle className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white" /></button></div><form onSubmit={handleSavePayment} className="p-4 space-y-4"><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">选择学员</label><select name="studentId" required className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white" defaultValue={paymentFilterStudentId !== 'all' ? paymentFilterStudentId : ''}><option value="" disabled>请选择学员...</option>{students.map(s => (<option key={s.id} value={s.id}>{s.name} (剩余: {(s.totalClasses - (studentStats[s.id]||0)).toFixed(2)} 课时)</option>))}</select></div><div className="grid grid-cols-2 gap-3"><div><label className="block text-xs font-bold text-green-600 dark:text-green-400 mb-1">充值课时数</label><input name="classCount" type="number" step="0.5" required placeholder="10" className="w-full border-2 border-green-100 dark:border-green-800 rounded-lg p-2 text-sm font-bold text-green-700 dark:text-green-400 focus:ring-2 focus:ring-green-500 outline-none dark:bg-gray-700" /></div><div><label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">充值金额 (¥)</label><input name="amount" type="number" required placeholder="2000" className="w-full border-2 border-blue-100 dark:border-blue-800 rounded-lg p-2 text-sm font-bold text-blue-700 dark:text-blue-400 focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700" /></div></div><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">充值时间</label><input name="date" type="datetime-local" required defaultValue={toLocalISOString(new Date())} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white" /></div><div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">备注</label><input name="note" placeholder="例如：微信转账..." className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" /></div><div className="pt-2"><button type="submit" className="w-full py-3 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-none flex items-center justify-center"><CheckCircle size={18} className="mr-2" /> 确认充值</button></div></form></div></div>)}

      {/* Confirm Dialog */}
      {confirmDialog.isOpen && (<div className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"><div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-sm w-full p-6 scale-100 animate-in zoom-in-95 duration-200"><div className="flex flex-col items-center text-center"><div className="w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4 text-red-600 dark:text-red-400"><AlertTriangle size={24} /></div><h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">{confirmDialog.title}</h3><p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{confirmDialog.message}</p><div className="flex gap-3 w-full"><button onClick={closeConfirm} disabled={confirmDialog.isLoading} className="flex-1 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">取消</button><button onClick={confirmDialog.onConfirm} disabled={confirmDialog.isLoading} className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 shadow-lg shadow-red-200 dark:shadow-none transition-all active:scale-95 flex items-center justify-center">{confirmDialog.isLoading ? '处理中...' : '确认'}</button></div></div></div></div>)}
    </div>
  );
}