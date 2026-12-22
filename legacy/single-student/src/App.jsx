import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  Calendar, 
  Users, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  ChevronDown, 
  CheckCircle, 
  XCircle, 
  Clock,
  Edit3,
  Trash2,
  CreditCard,
  Banknote,
  Filter,
  AlignJustify,
  Download,
  Upload,
  Save,
  AlertTriangle,
  Sun,
  Moon,
  Zap
} from 'lucide-react';

// --- Local Storage Key ---
const STORAGE_KEY = 'badminton_coach_local_v1';

// --- Helper Functions ---
const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
};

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
    return `${date.getFullYear()}-${pad(date.getMonth()+1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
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
  const [viewMode, setViewMode] = useState('day'); // 'day' | 'week' | 'month'
  const [isDarkMode, setIsDarkMode] = useState(false);
  
  // Data State
  const [students, setStudents] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [payments, setPayments] = useState([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  
  // UI State
  const [currentDate, setCurrentDate] = useState(new Date());
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false); 
  const [isDataMenuOpen, setIsDataMenuOpen] = useState(false);
  
  const [editingStudent, setEditingStudent] = useState(null);
  const [paymentFilterStudentId, setPaymentFilterStudentId] = useState('all'); 
  
  // Refs
  const fileInputRef = useRef(null);
  const tempImportDataRef = useRef(null); 

  // Confirm Dialog State
  const [confirmDialog, setConfirmDialog] = useState({
      isOpen: false,
      title: '',
      message: '',
      isLoading: false,
      onConfirm: null
  });
  
  // Class Modal State
  const [modalState, setModalState] = useState({
      dateStr: '',
      existingClass: null,
      startTime: '09:00',
      endTime: '10:00',
      classUnits: 1
  });

  // --- 1. Init Effects (Load Data & Theme) ---
  useEffect(() => {
    // Load Data from LocalStorage
    try {
        const storedData = localStorage.getItem(STORAGE_KEY);
        if (storedData) {
            const parsedData = JSON.parse(storedData);
            setStudents(parsedData.students || []);
            setSchedules(parsedData.schedules || []);
            setPayments(parsedData.payments || []);
        }
    } catch (error) {
        console.error("Failed to load data:", error);
    } finally {
        setIsDataLoaded(true);
    }

    // Check System Dark Mode Preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        setIsDarkMode(true);
    }
  }, []);

  // --- 2. Save Data to LocalStorage ---
  useEffect(() => {
      if (isDataLoaded) {
          const dataToSave = { students, schedules, payments };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));
      }
  }, [students, schedules, payments, isDataLoaded]);

  // --- Helper: Dialog ---
  const openConfirm = (title, message, onConfirm) => {
      setConfirmDialog({ isOpen: true, title, message, isLoading: false, onConfirm });
  };
  const closeConfirm = () => setConfirmDialog(prev => ({ ...prev, isOpen: false }));

  // --- Import / Export ---
  const handleExportData = () => {
      const dataStr = JSON.stringify({ students, schedules, payments }, null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `羽毛球助手备份_${formatDate(new Date())}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setIsDataMenuOpen(false);
  };

  const handleImportClick = () => {
      fileInputRef.current.click();
  };

  const handleFileChange = (event) => {
      const file = event.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
          try {
              const importedData = JSON.parse(e.target.result);
              if (importedData && typeof importedData === 'object') {
                  tempImportDataRef.current = {
                      students: Array.isArray(importedData.students) ? importedData.students : [],
                      schedules: Array.isArray(importedData.schedules) ? importedData.schedules : [],
                      payments: Array.isArray(importedData.payments) ? importedData.payments : [],
                  };

                  openConfirm(
                      '恢复数据备份', 
                      `解析成功！找到 ${tempImportDataRef.current.students.length} 名学员，${tempImportDataRef.current.schedules.length} 节排课。确定要覆盖当前数据吗？`,
                      () => {
                          const { students, schedules, payments } = tempImportDataRef.current;
                          setStudents(students);
                          setSchedules(schedules);
                          setPayments(payments);
                          // Force save
                          localStorage.setItem(STORAGE_KEY, JSON.stringify({ students, schedules, payments }));
                          closeConfirm();
                          setIsDataMenuOpen(false);
                      }
                  );
              } else {
                  alert('文件格式错误：不是有效的备份文件。');
              }
          } catch (error) {
              console.error(error);
              alert('读取失败：文件可能已损坏。');
          }
      };
      reader.readAsText(file);
      event.target.value = ''; 
  };

  // --- Derived State ---
  const dateStr = formatDate(currentDate);
  const dailySchedules = useMemo(() => {
    return schedules
      .filter(s => s.date === dateStr)
      .sort((a, b) => timeToMinutes(a.time) - timeToMinutes(b.time));
  }, [schedules, dateStr]);

  const filteredPayments = useMemo(() => {
      if (paymentFilterStudentId === 'all') return payments;
      return payments.filter(p => p.studentId === paymentFilterStudentId);
  }, [payments, paymentFilterStudentId]);

  const jumpToPaymentHistory = (studentId) => {
      setPaymentFilterStudentId(studentId);
      setActiveTab('payments');
  };

  // --- Handlers: Payments ---
  const handleSavePayment = (e) => {
      e.preventDefault();
      const form = e.target;
      const studentId = form.studentId.value;
      const amount = parseFloat(form.amount.value) || 0;
      const classCount = parseFloat(form.classCount.value) || 0;
      const date = form.date.value;
      const note = form.note.value;

      const newPayment = {
          id: generateId(),
          studentId, amount, classCount, date, note, createdAt: new Date().toISOString()
      };

      setPayments(prev => [newPayment, ...prev]);
      setStudents(prev => prev.map(s => s.id === studentId ? { ...s, totalClasses: (s.totalClasses || 0) + classCount, updatedAt: new Date().toISOString() } : s));
      setIsPaymentModalOpen(false);
  };

  const handleDeletePayment = (payment) => {
      openConfirm('删除缴费记录', '确定删除这条缴费记录吗？删除后，对应的课时数将从学员账户中自动扣除。', () => {
          setPayments(prev => prev.filter(p => p.id !== payment.id));
          setStudents(prev => prev.map(s => s.id === payment.studentId ? { ...s, totalClasses: Math.max(0, (s.totalClasses || 0) - payment.classCount), updatedAt: new Date().toISOString() } : s));
          closeConfirm();
      });
  };

  // --- Handlers: Students ---
  const handleSaveStudent = (e) => {
    e.preventDefault();
    const form = e.target;
    const isNew = !editingStudent;
    
    const formData = {
      name: form.name.value,
      phone: form.phone.value,
      pricePerClass: parseFloat(form.pricePerClass.value) || 0,
      level: form.level.value,
      strengths: form.strengths.value,
      weaknesses: form.weaknesses.value,
      notes: form.notes.value,
      updatedAt: new Date().toISOString(),
    };

    if (isNew) {
        const newStudent = {
            id: generateId(),
            ...formData,
            totalClasses: parseFloat(form.totalClasses.value) || 0,
            usedClasses: 0,
            createdAt: new Date().toISOString()
        };
        setStudents(prev => [newStudent, ...prev]);
    } else {
        setStudents(prev => prev.map(s => s.id === editingStudent.id ? { ...s, ...formData } : s));
    }
    setIsStudentModalOpen(false);
    setEditingStudent(null);
  };

  const handleDeleteStudent = (id) => {
    const student = students.find(s => s.id === id);
    openConfirm('删除学员', `确定要删除学员“${student?.name}”吗？此操作不可恢复。`, () => {
        setStudents(prev => prev.filter(s => s.id !== id));
        closeConfirm();
    });
  };

  // --- Handlers: Schedule ---
  const handleDateChange = (step) => {
    const newDate = new Date(currentDate);
    if (viewMode === 'day') newDate.setDate(newDate.getDate() + step);
    if (viewMode === 'week') newDate.setDate(newDate.getDate() + step * 7);
    if (viewMode === 'month') newDate.setMonth(newDate.getMonth() + step);
    setCurrentDate(newDate);
  };

  const openClassModal = (startTime, existingClass = null, targetDateStr = dateStr) => {
    const initialEndTime = existingClass?.endTime || calculateDefaultEndTime(startTime);
    const initialUnits = existingClass?.classUnits || calculateDurationInHours(startTime, initialEndTime);
    setModalState({
        dateStr: targetDateStr,
        existingClass,
        startTime: existingClass?.time || startTime,
        endTime: initialEndTime,
        classUnits: initialUnits
    });
    setIsClassModalOpen(true);
  };

  const handleTimeChange = (field, value) => {
      setModalState(prev => {
          const newState = { ...prev, [field]: value };
          if (newState.startTime && newState.endTime) {
              newState.classUnits = calculateDurationInHours(newState.startTime, newState.endTime);
          }
          return newState;
      });
  };

  const handleSafeSaveClass = (e) => {
      e.preventDefault();
      const form = e.target;
      const studentId = form.studentId.value;
      const status = form.status.value;
      const newClassUnits = parseFloat(form.classUnits.value) || 1;
      const targetDate = modalState.dateStr || dateStr;

      const classData = {
        date: targetDate,
        time: modalState.startTime,
        endTime: modalState.endTime,
        classUnits: newClassUnits,
        studentId,
        status,
        notes: form.notes.value,
        updatedAt: new Date().toISOString(),
      };

      const updateStudentBalance = (sId, delta) => {
          setStudents(prev => prev.map(s => s.id === sId ? { ...s, usedClasses: (s.usedClasses || 0) + delta } : s));
      };

      if (modalState.existingClass) {
          const existing = modalState.existingClass;
          setSchedules(prev => prev.map(s => s.id === existing.id ? { ...s, ...classData } : s));
          if (existing.studentId === studentId) {
              let net = 0;
              if (existing.status === 'present') net -= (existing.classUnits || 1);
              if (status === 'present') net += newClassUnits;
              if (net !== 0) updateStudentBalance(studentId, net);
          } else {
              if (existing.status === 'present') updateStudentBalance(existing.studentId, -(existing.classUnits || 1));
              if (status === 'present') updateStudentBalance(studentId, newClassUnits);
          }
      } else {
          setSchedules(prev => [...prev, { id: generateId(), ...classData, createdAt: new Date().toISOString() }]);
          if (status === 'present') updateStudentBalance(studentId, newClassUnits);
      }
      setIsClassModalOpen(false);
  };

  const handleDeleteClass = () => {
      if (!modalState.existingClass) return;
      openConfirm('删除课程', '确定要删除这条排课记录吗？如果已签到，学员的已用课时将退回。', () => {
          const existing = modalState.existingClass;
          if (existing.status === 'present') {
              setStudents(prev => prev.map(s => s.id === existing.studentId ? { ...s, usedClasses: Math.max(0, (s.usedClasses || 0) - (existing.classUnits || 1)) } : s));
          }
          setSchedules(prev => prev.filter(s => s.id !== existing.id));
          closeConfirm();
          setIsClassModalOpen(false);
      });
  };

  // --- UI Helpers ---
  const getStatusColor = (status) => {
    switch(status) {
      case 'present': return 'bg-green-100 text-green-800 border-green-200 dark:bg-green-900/40 dark:text-green-300 dark:border-green-800';
      case 'leave': return 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900/40 dark:text-yellow-300 dark:border-yellow-800';
      case 'absent': return 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900/40 dark:text-red-300 dark:border-red-800';
      default: return 'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-900/40 dark:text-blue-300 dark:border-blue-800';
    }
  };
  
  const getStatusLabel = (status) => ({'scheduled':'待上','present':'已到','leave':'请假','absent':'缺席'}[status]);

  // --- Render Views ---
  const renderDayView = () => (
    <div className="pb-20">
        <div className="relative mt-2">
            {generateTimeSlots().map(slotTime => {
                const slotMin = timeToMinutes(slotTime);
                const activeClass = dailySchedules.find(s => {
                    const start = timeToMinutes(s.time);
                    const end = timeToMinutes(s.endTime || calculateDefaultEndTime(s.time));
                    return slotMin >= start && slotMin < end;
                });
                const isStart = activeClass?.time === slotTime;
                const classEndMin = activeClass ? timeToMinutes(activeClass.endTime || calculateDefaultEndTime(activeClass.time)) : 0;
                const isLastSlot = activeClass && (classEndMin - slotMin <= 30);
                const student = activeClass ? students.find(s => s.id === activeClass.studentId) : null;

                return (
                    <div key={slotTime} onClick={() => openClassModal(isStart || !activeClass ? slotTime : activeClass.time, activeClass)} className={`flex min-h-[60px] group ${!activeClass ? 'hover:bg-gray-50 dark:hover:bg-gray-800/50' : ''}`}>
                        <div className="w-16 text-gray-400 dark:text-gray-500 text-xs font-medium py-3 pr-3 text-right border-r border-gray-100 dark:border-gray-700 flex-shrink-0 select-none relative">
                            <span className="-translate-y-1/2 block transform">{slotTime}</span>
                        </div>
                        <div className="flex-1 relative p-1 border-b border-gray-100 dark:border-gray-800">
                            {activeClass ? (
                                <div className={`w-full h-full px-3 py-2 transition-all border-x cursor-pointer ${getStatusColor(activeClass.status)} ${isStart ? 'border-t rounded-t-lg' : 'border-t-0 border-t-transparent'} ${isLastSlot ? 'border-b rounded-b-lg mb-1 shadow-sm' : 'border-b-0'}`}>
                                    {isStart && (
                                        <div className="flex justify-between items-start animate-in fade-in zoom-in-95 duration-200">
                                            <div>
                                                <div className="font-bold">{student?.name || '未知学员'}</div>
                                                <div className="text-xs opacity-75 mt-0.5 flex items-center"><Clock size={10} className="mr-1"/>{activeClass.time} - {activeClass.endTime || calculateDefaultEndTime(activeClass.time)}</div>
                                            </div>
                                            <div className="flex flex-col items-end">
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold mb-1 bg-white/50 dark:bg-black/20`}>{getStatusLabel(activeClass.status)}</span>
                                                <span className="text-[10px] opacity-60">{activeClass.classUnits || 1} 课时</span>
                                            </div>
                                        </div>
                                    )}
                                    {isStart && activeClass.notes && <div className="text-xs mt-1 opacity-60 truncate flex items-center"><AlignJustify size={10} className="mr-1"/> {activeClass.notes}</div>}
                                </div>
                            ) : (
                                <div className="h-full flex items-center pl-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 cursor-pointer">
                                    <div className="bg-blue-50 dark:bg-blue-900/30 text-blue-400 dark:text-blue-300 rounded-lg px-3 py-1 text-xs flex items-center"><Plus size={12} className="mr-1"/> 排课</div>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })}
        </div>
    </div>
  );

  const renderWeekView = () => {
    const start = getStartOfWeek(currentDate);
    const weekDays = Array.from({length: 7}, (_, i) => {
        const d = new Date(start); d.setDate(start.getDate() + i); return d;
    });

    return (
        <div className="pb-20 p-3 space-y-3">
            {weekDays.map(d => {
                const dStr = formatDate(d);
                const daySchedules = schedules.filter(s => s.date === dStr).sort((a,b) => timeToMinutes(a.time) - timeToMinutes(b.time));
                const isToday = dStr === formatDate(new Date());
                return (
                    <div key={dStr} className={`bg-white dark:bg-gray-800 rounded-xl border shadow-sm ${isToday ? 'border-blue-300 dark:border-blue-600 shadow-blue-100 dark:shadow-none' : 'border-gray-200 dark:border-gray-700'}`}>
                         <div className={`p-2 px-3 border-b border-gray-100 dark:border-gray-700 flex justify-between items-center ${isToday ? 'bg-blue-50 dark:bg-blue-900/30 rounded-t-xl' : 'bg-gray-50 dark:bg-gray-800 rounded-t-xl'}`} onClick={() => { setCurrentDate(d); setViewMode('day'); }}>
                            <div className="font-bold text-gray-700 dark:text-gray-200">{d.toLocaleDateString('zh-CN', { weekday: 'short' })} <span className="text-xs font-normal text-gray-500 dark:text-gray-400 ml-1">{d.getMonth()+1}/{d.getDate()}</span></div>
                            <div className="text-xs text-gray-400 dark:text-gray-500">{daySchedules.length} 节课</div>
                         </div>
                         <div className="p-2 space-y-2">
                            {daySchedules.length > 0 ? daySchedules.map(s => {
                                const stu = students.find(stu => stu.id === s.studentId);
                                return (
                                    <div key={s.id} onClick={() => openClassModal(s.time, s, dStr)} className={`flex items-center justify-between text-sm p-2 rounded border ${getStatusColor(s.status)} bg-opacity-50 cursor-pointer`}>
                                        <div className="flex items-center gap-2"><span className="font-mono text-xs font-bold opacity-80 bg-white/50 dark:bg-black/20 px-1 rounded whitespace-nowrap">{s.time}</span><span className="truncate max-w-[100px] font-bold">{stu?.name || '未知'}</span></div>
                                        <span className="text-xs opacity-70">{getStatusLabel(s.status)}</span>
                                    </div>
                                );
                            }) : <div onClick={() => { setCurrentDate(d); setViewMode('day'); }} className="text-center py-2 text-gray-300 dark:text-gray-600 text-xs cursor-pointer hover:text-gray-400">无课程 (点击添加)</div>}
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
        <div className="pb-20 p-2">
            <div className="grid grid-cols-7 mb-2">
                {['一', '二', '三', '四', '五', '六', '日'].map(d => <div key={d} className="text-center text-xs text-gray-400 dark:text-gray-500 font-bold py-2">{d}</div>)}
            </div>
            <div className="grid grid-cols-7 gap-1 auto-rows-fr">
                {grid.map((cell, idx) => {
                    const dStr = formatDate(cell.date);
                    const daySchedules = schedules.filter(s => s.date === dStr);
                    const isToday = dStr === formatDate(new Date());
                    const hasPresent = daySchedules.some(s => s.status === 'present');
                    return (
                        <div key={idx} onClick={() => { setCurrentDate(cell.date); setViewMode('day'); }} className={`aspect-square rounded-lg flex flex-col items-center justify-start pt-2 cursor-pointer relative border ${cell.isCurrentMonth ? 'bg-white dark:bg-gray-800 dark:border-gray-700 border-gray-100' : 'bg-gray-50 dark:bg-gray-900 border-transparent text-gray-300 dark:text-gray-700'} ${isToday ? 'ring-2 ring-blue-400 z-10' : ''}`}>
                            <span className={`text-sm font-medium ${cell.isCurrentMonth ? 'text-gray-700 dark:text-gray-200' : ''}`}>{cell.date.getDate()}</span>
                            <div className="flex gap-0.5 mt-1 flex-wrap justify-center px-1 w-full">
                                {daySchedules.length > 0 && <div className={`w-1.5 h-1.5 rounded-full ${hasPresent ? 'bg-green-500' : 'bg-blue-500'}`}></div>}
                                {daySchedules.length > 1 && <div className="text-[8px] leading-none text-gray-400 dark:text-gray-600 font-bold">+{daySchedules.length - 1}</div>}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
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

  if (!isDataLoaded) return <div className="flex h-screen items-center justify-center text-gray-500 bg-gray-50 dark:bg-gray-900">加载数据中...</div>;

  return (
    <div className={`flex flex-col h-screen font-sans transition-colors duration-300 ${isDarkMode ? 'dark bg-gray-900 text-gray-100' : 'bg-gray-50 text-gray-900'} max-w-md mx-auto shadow-2xl overflow-hidden border-x border-gray-200 dark:border-gray-800 relative`}>
      
      {/* Header */}
      <header className="bg-blue-600 text-white p-4 shadow-md z-10 flex flex-col gap-3 dark:bg-gray-800 dark:border-b dark:border-gray-700">
        <div className="flex justify-between items-center">
          <h1 className="text-xl font-bold tracking-wide flex items-center gap-2">
             <Zap size={20} className="text-yellow-300 fill-yellow-300" />
             {activeTab === 'schedule' ? '课时安排' : (activeTab === 'students' ? '学员管理' : '缴费记录')}
          </h1>
          <div className="flex gap-2">
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-full hover:bg-blue-700 dark:hover:bg-gray-700 transition-colors">{isDarkMode ? <Sun size={20} /> : <Moon size={20} />}</button>
            <div className="relative">
                <button onClick={() => setIsDataMenuOpen(!isDataMenuOpen)} className="p-2 rounded-full hover:bg-blue-700 dark:hover:bg-gray-700 transition-colors"><Save size={20} /></button>
                {isDataMenuOpen && (
                    <div className="absolute right-0 top-10 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 rounded-xl shadow-xl p-2 w-40 z-50 border border-gray-100 dark:border-gray-700 animate-in fade-in zoom-in-95 duration-200 origin-top-right">
                        <button onClick={handleExportData} className="w-full text-left px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg text-sm flex items-center gap-2"><Download size={16} /> 导出备份</button>
                        <button onClick={handleImportClick} className="w-full text-left px-3 py-2 hover:bg-gray-50 dark:hover:bg-gray-700 rounded-lg text-sm flex items-center gap-2 text-blue-600 dark:text-blue-400"><Upload size={16} /> 恢复数据</button>
                        <input type="file" ref={fileInputRef} className="hidden" accept=".json" onChange={handleFileChange} />
                    </div>
                )}
            </div>
            {activeTab === 'students' && <button onClick={() => { setEditingStudent(null); setIsStudentModalOpen(true); }} className="bg-white text-blue-600 dark:bg-gray-700 dark:text-blue-400 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 shadow-sm transition-all active:scale-95"><Plus size={20} /></button>}
            {activeTab === 'payments' && <button onClick={() => { setPaymentFilterStudentId('all'); setIsPaymentModalOpen(true); }} className="bg-white text-blue-600 dark:bg-gray-700 dark:text-blue-400 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-600 shadow-sm transition-all active:scale-95"><Plus size={20} /></button>}
          </div>
        </div>

        {activeTab === 'schedule' && (
            <div className="flex justify-between items-center bg-blue-700/50 dark:bg-gray-700/50 p-1 rounded-xl">
                <div className="flex items-center space-x-1">
                    <button onClick={() => handleDateChange(-1)} className="p-1 hover:bg-blue-600 dark:hover:bg-gray-600 rounded text-white/80 hover:text-white"><ChevronLeft size={20} /></button>
                    <span className="font-medium text-sm px-1 min-w-[100px] text-center">{getHeaderTitle()}</span>
                    <button onClick={() => handleDateChange(1)} className="p-1 hover:bg-blue-600 dark:hover:bg-gray-600 rounded text-white/80 hover:text-white"><ChevronRight size={20} /></button>
                </div>
                <div className="flex bg-blue-800 dark:bg-gray-900 rounded-lg p-0.5">
                    {['day', 'week', 'month'].map(mode => (
                        <button 
                            key={mode} 
                            onClick={() => setViewMode(mode)} 
                            className={`px-2 py-1 rounded-md text-xs font-bold transition-all ${viewMode === mode ? 'bg-white text-blue-800 dark:bg-gray-700 dark:text-gray-200 shadow-sm' : 'text-blue-200 hover:text-white'}`}
                        >
                            {{day: '日', week: '周', month: '月'}[mode]}
                        </button>
                    ))}
                </div>
            </div>
        )}
      </header>

      {/* Content Area */}
      <main className="flex-1 overflow-y-auto bg-white dark:bg-gray-900 relative">
        {activeTab === 'schedule' && (
            <>
                {viewMode === 'day' && renderDayView()}
                {viewMode === 'week' && renderWeekView()}
                {viewMode === 'month' && renderMonthView()}
            </>
        )}

        {activeTab === 'students' && (
          <div className="p-4 pb-20 space-y-4">
            <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-xl border border-blue-100 dark:border-blue-800">
                    <div className="text-blue-500 dark:text-blue-400 text-xs font-bold uppercase">总学员</div>
                    <div className="text-2xl font-bold text-blue-800 dark:text-blue-200">{students.length}</div>
                </div>
                <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-xl border border-green-100 dark:border-green-800">
                    <div className="text-green-500 dark:text-green-400 text-xs font-bold uppercase">总剩余课时</div>
                    <div className="text-2xl font-bold text-green-800 dark:text-green-200">
                        {students.reduce((acc, s) => acc + (s.totalClasses - (s.usedClasses || 0)), 0).toFixed(1)}
                    </div>
                </div>
            </div>

            {students.map(student => {
              const balance = (student.totalClasses - student.usedClasses) * student.pricePerClass;
              const remainingClasses = student.totalClasses - student.usedClasses;
              const isLowBalance = remainingClasses <= 2;

              return (
                <div key={student.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 active:shadow-md transition-shadow">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center">
                      <div className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-300 font-bold mr-3">{student.name.charAt(0)}</div>
                      <div>
                        <h3 className="font-bold text-lg text-gray-800 dark:text-gray-100">{student.name}</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center">{student.level || '初级'} • {student.phone}</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                         <button onClick={() => jumpToPaymentHistory(student.id)} className="text-gray-400 dark:text-gray-500 hover:text-green-600 dark:hover:text-green-400 p-2 rounded hover:bg-green-50 dark:hover:bg-green-900/30" title="查看缴费"><CreditCard size={18} /></button>
                         <button onClick={() => { setEditingStudent(student); setIsStudentModalOpen(true); }} className="text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 p-2 rounded hover:bg-gray-50 dark:hover:bg-gray-700"><Edit3 size={18} /></button>
                         <button onClick={() => handleDeleteStudent(student.id)} className="text-gray-400 dark:text-gray-500 hover:text-red-600 dark:hover:text-red-400 p-2 rounded hover:bg-red-50 dark:hover:bg-red-900/30"><Trash2 size={18} /></button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-3 border-t border-gray-50 dark:border-gray-700 mt-2">
                    <div className="text-center border-r border-gray-100 dark:border-gray-700">
                        <div className="text-xs text-gray-400 dark:text-gray-500">已上课时</div>
                        <div className="font-semibold text-gray-700 dark:text-gray-200">{student.usedClasses || 0}</div>
                    </div>
                    <div className="text-center border-r border-gray-100 dark:border-gray-700">
                        <div className="text-xs text-gray-400 dark:text-gray-500">剩余课时</div>
                        <div className={`font-semibold ${isLowBalance ? 'text-red-500 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>{parseFloat(remainingClasses).toFixed(1)}</div>
                        {isLowBalance && <div className="text-[10px] text-red-500 dark:text-red-400 font-bold animate-pulse">需续费</div>}
                    </div>
                    <div className="text-center">
                        <div className="text-xs text-gray-400 dark:text-gray-500">剩余金额</div>
                        <div className="font-semibold text-gray-700 dark:text-gray-200">¥{balance.toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              );
            })}
            {students.length === 0 && <div className="text-center text-gray-400 dark:text-gray-500 mt-10"><Users size={48} className="mx-auto mb-2 opacity-20" /><p>还没有学员，点击右上角添加</p></div>}
          </div>
        )}

        {activeTab === 'payments' && (
            <div className="p-4 pb-20 space-y-4">
                <div className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 mb-4">
                    <div className="flex items-center space-x-2">
                        <Filter size={16} className="text-gray-400 dark:text-gray-500" />
                        <select value={paymentFilterStudentId} onChange={(e) => setPaymentFilterStudentId(e.target.value)} className="w-full text-sm text-gray-700 dark:text-gray-200 bg-transparent border-none focus:ring-0 cursor-pointer outline-none">
                            <option value="all" className="dark:bg-gray-800">所有学员的记录</option>
                            {students.map(s => <option key={s.id} value={s.id} className="dark:bg-gray-800">{s.name}</option>)}
                        </select>
                    </div>
                </div>

                {filteredPayments.map(payment => {
                    const student = students.find(s => s.id === payment.studentId);
                    return (
                        <div key={payment.id} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4 flex justify-between items-center">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-gray-800 dark:text-gray-200 text-lg">{student?.name || '未知学员'}</span>
                                    <span className="text-xs bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 px-2 py-0.5 rounded-full font-bold">+{payment.classCount}课时</span>
                                </div>
                                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex items-center">
                                    <Calendar size={12} className="mr-1"/> {formatDisplayDateTime(payment.date)}
                                    {payment.note && <span className="ml-2 border-l border-gray-300 dark:border-gray-600 pl-2">{payment.note}</span>}
                                </div>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                                <div className="font-bold text-blue-600 dark:text-blue-400 flex items-center"><span className="text-xs mr-0.5">¥</span>{payment.amount}</div>
                                <button onClick={() => handleDeletePayment(payment)} className="text-gray-300 dark:text-gray-500 hover:text-red-500 dark:hover:text-red-400"><Trash2 size={16} /></button>
                            </div>
                        </div>
                    );
                })}
                {filteredPayments.length === 0 && <div className="text-center py-10 text-gray-400 dark:text-gray-500"><Banknote size={48} className="mx-auto mb-2 opacity-20" /><p>暂无缴费记录</p></div>}
            </div>
        )}
      </main>

      {/* Navigation */}
      <nav className="bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 flex justify-around py-3 pb-5 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-20">
        <button onClick={() => setActiveTab('schedule')} className={`flex flex-col items-center space-y-1 ${activeTab === 'schedule' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}><Calendar size={24} strokeWidth={activeTab === 'schedule' ? 2.5 : 2} /><span className="text-xs font-medium">日程安排</span></button>
        <button onClick={() => setActiveTab('students')} className={`flex flex-col items-center space-y-1 ${activeTab === 'students' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}><Users size={24} strokeWidth={activeTab === 'students' ? 2.5 : 2} /><span className="text-xs font-medium">学员统计</span></button>
        <button onClick={() => setActiveTab('payments')} className={`flex flex-col items-center space-y-1 ${activeTab === 'payments' ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 dark:text-gray-500'}`}><CreditCard size={24} strokeWidth={activeTab === 'payments' ? 2.5 : 2} /><span className="text-xs font-medium">缴费记录</span></button>
      </nav>

      {/* Modals */}
      {isStudentModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-sm overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-300">
            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center">
              <h2 className="font-bold text-lg text-gray-800 dark:text-gray-100">{editingStudent ? '编辑学员' : '添加新学员'}</h2>
              <button onClick={() => setIsStudentModalOpen(false)}><XCircle className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white" /></button>
            </div>
            <form onSubmit={handleSaveStudent} className="p-4 space-y-3 overflow-y-auto max-h-[70vh]">
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">姓名</label><input name="name" required defaultValue={editingStudent?.name} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" placeholder="输入姓名" /></div>
                <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">电话</label><input name="phone" defaultValue={editingStudent?.phone} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" placeholder="联系方式" /></div>
              </div>
              <div className="bg-blue-50 dark:bg-blue-900/20 p-3 rounded-lg border border-blue-100 dark:border-blue-800 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                        <label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">{editingStudent ? '总购买课时 (只读)' : '初始课时'}</label>
                        <input name="totalClasses" type="number" step="0.5" required={!editingStudent} defaultValue={editingStudent?.totalClasses} disabled={!!editingStudent} placeholder="0" className={`w-full border border-blue-200 dark:border-blue-800 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none font-bold text-blue-800 dark:text-blue-200 ${editingStudent ? 'bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed' : 'dark:bg-gray-700'}`} />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">单节课价格 (¥)</label>
                        <input name="pricePerClass" type="number" required defaultValue={editingStudent?.pricePerClass} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" placeholder="0" />
                    </div>
                  </div>
                  {editingStudent ? (
                      <div className="flex justify-between items-center text-xs pt-1">
                          <span className="text-gray-500 dark:text-gray-400">已消耗: <span className="font-bold">{editingStudent.usedClasses || 0}</span> 课时</span>
                          <span className="text-green-600 dark:text-green-400 font-bold">剩余: {(editingStudent.totalClasses - (editingStudent.usedClasses || 0)).toFixed(1)} 课时</span>
                      </div>
                  ) : <div className="text-xs text-blue-400 pt-1">提示：后续充值请使用“缴费记录”功能</div>}
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">学员水平</label>
                <select name="level" defaultValue={editingStudent?.level || '初学'} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white">
                    <option value="初学">初学 (入门阶段)</option><option value="中级">中级 (动作定型)</option><option value="高级">高级 (战术训练)</option><option value="校队">校队/专业</option>
                </select>
              </div>
              <div className="grid grid-cols-1 gap-3">
                <div><label className="block text-xs font-bold text-green-600 dark:text-green-400 mb-1">擅长技术</label><textarea name="strengths" rows="1" defaultValue={editingStudent?.strengths} className="w-full border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 rounded-lg p-2 text-sm focus:ring-2 focus:ring-green-500 outline-none dark:text-white" /></div>
                <div><label className="block text-xs font-bold text-red-500 dark:text-red-400 mb-1">待改进/弱点</label><textarea name="weaknesses" rows="1" defaultValue={editingStudent?.weaknesses} className="w-full border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 rounded-lg p-2 text-sm focus:ring-2 focus:ring-red-500 outline-none dark:text-white" /></div>
              </div>
              <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">备注</label><textarea name="notes" rows="1" defaultValue={editingStudent?.notes} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" /></div>
              <div className="flex gap-3 pt-2"><button type="submit" className="w-full py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-none">{editingStudent ? '保存信息' : '添加学员'}</button></div>
            </form>
          </div>
        </div>
      )}

      {isPaymentModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-xl w-full max-w-sm overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-300">
            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center">
              <h2 className="font-bold text-lg text-gray-800 dark:text-gray-100">添加缴费/充值记录</h2>
              <button onClick={() => setIsPaymentModalOpen(false)}><XCircle className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white" /></button>
            </div>
            <form onSubmit={handleSavePayment} className="p-4 space-y-4">
                <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">选择学员</label><select name="studentId" required className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white" defaultValue={paymentFilterStudentId !== 'all' ? paymentFilterStudentId : ''}><option value="" disabled>请选择学员...</option>{students.map(s => (<option key={s.id} value={s.id}>{s.name} (剩余: {(s.totalClasses - (s.usedClasses || 0)).toFixed(1)} 课时)</option>))}</select></div>
                <div className="grid grid-cols-2 gap-3">
                    <div><label className="block text-xs font-bold text-green-600 dark:text-green-400 mb-1">充值课时数</label><input name="classCount" type="number" step="0.5" required placeholder="10" className="w-full border-2 border-green-100 dark:border-green-800 rounded-lg p-2 text-sm font-bold text-green-700 dark:text-green-400 focus:ring-2 focus:ring-green-500 outline-none dark:bg-gray-700" /></div>
                    <div><label className="block text-xs font-bold text-blue-600 dark:text-blue-400 mb-1">充值金额 (¥)</label><input name="amount" type="number" required placeholder="2000" className="w-full border-2 border-blue-100 dark:border-blue-800 rounded-lg p-2 text-sm font-bold text-blue-700 dark:text-blue-400 focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700" /></div>
                </div>
                <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">充值时间</label><input name="date" type="datetime-local" required defaultValue={toLocalISOString(new Date())} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white" /></div>
                <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">备注</label><input name="note" placeholder="例如：微信转账..." className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" /></div>
                <div className="pt-2"><button type="submit" className="w-full py-3 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-none flex items-center justify-center"><CheckCircle size={18} className="mr-2" /> 确认充值</button></div>
            </form>
          </div>
        </div>
      )}

      {isClassModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end sm:items-center justify-center p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-sm overflow-hidden shadow-2xl animate-in slide-in-from-bottom-10 duration-300">
            <div className="bg-gray-50 dark:bg-gray-700 px-4 py-3 border-b border-gray-200 dark:border-gray-600 flex justify-between items-center">
              <div><h2 className="font-bold text-lg text-gray-800 dark:text-gray-100">{modalState.existingClass ? '编辑课程' : '新增排课'}</h2><p className="text-xs text-gray-500 dark:text-gray-400">{modalState.dateStr}</p></div>
              <button onClick={() => setIsClassModalOpen(false)}><XCircle className="text-gray-400 hover:text-gray-600 dark:text-gray-300 dark:hover:text-white" /></button>
            </div>
            <form onSubmit={handleSafeSaveClass} className="p-4 space-y-4">
              <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">选择学员</label><select name="studentId" required defaultValue={modalState.existingClass?.studentId || ''} disabled={!!modalState.existingClass} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white dark:bg-gray-700 dark:text-white"><option value="" disabled>请选择学员...</option>{students.map(s => (<option key={s.id} value={s.id}>{s.name} (剩余: {(s.totalClasses - (s.usedClasses || 0)).toFixed(1)} 课时)</option>))}</select></div>
              <div className="grid grid-cols-3 gap-3">
                 <div className="col-span-2 grid grid-cols-2 gap-2">
                     <div><label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 mb-1 text-center">开始</label><select value={modalState.startTime} onChange={(e) => handleTimeChange('startTime', e.target.value)} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm font-mono text-center outline-none bg-white dark:bg-gray-700 dark:text-white">{generateTimeOptions().map(t => <option key={`start-${t}`} value={t}>{t}</option>)}</select></div>
                     <div><label className="block text-[10px] font-bold text-gray-400 dark:text-gray-500 mb-1 text-center">结束</label><select value={modalState.endTime} onChange={(e) => handleTimeChange('endTime', e.target.value)} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm font-mono text-center outline-none bg-white dark:bg-gray-700 dark:text-white">{generateTimeOptions().map(t => <option key={`end-${t}`} value={t}>{t}</option>)}</select></div>
                 </div>
                 <div><label className="block text-[10px] font-bold text-blue-500 mb-1 text-center">扣课时</label><input name="classUnits" type="number" step="0.5" value={modalState.classUnits} onChange={(e) => setModalState(prev => ({...prev, classUnits: e.target.value}))} className="w-full border-2 border-blue-100 dark:border-blue-800 rounded-lg p-2 text-sm font-extrabold text-blue-700 dark:text-blue-300 text-center outline-none focus:ring-2 focus:ring-blue-500 dark:bg-gray-700" /></div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-2">签到状态</label>
                <div className="grid grid-cols-4 gap-2">
                    {['scheduled', 'present', 'leave', 'absent'].map(status => (
                        <label key={status} className={`cursor-pointer border dark:border-gray-600 rounded-lg p-2 text-center text-xs font-bold transition-all dark:text-gray-300 ${status === 'scheduled' ? 'has-[:checked]:bg-blue-100 dark:has-[:checked]:bg-blue-900/40 has-[:checked]:text-blue-700 dark:has-[:checked]:text-blue-300 has-[:checked]:border-blue-300 dark:has-[:checked]:border-blue-700' : ''} ${status === 'present' ? 'has-[:checked]:bg-green-100 dark:has-[:checked]:bg-green-900/40 has-[:checked]:text-green-700 dark:has-[:checked]:text-green-300 has-[:checked]:border-green-300 dark:has-[:checked]:border-green-700' : ''} ${status === 'leave' ? 'has-[:checked]:bg-yellow-100 dark:has-[:checked]:bg-yellow-900/40 has-[:checked]:text-yellow-700 dark:has-[:checked]:text-yellow-300 has-[:checked]:border-yellow-300 dark:has-[:checked]:border-yellow-700' : ''} ${status === 'absent' ? 'has-[:checked]:bg-red-100 dark:has-[:checked]:bg-red-900/40 has-[:checked]:text-red-700 dark:has-[:checked]:text-red-300 has-[:checked]:border-red-300 dark:has-[:checked]:border-red-700' : ''}`}>
                            <input type="radio" name="status" value={status} defaultChecked={modalState.existingClass?.status === status || (!modalState.existingClass && status === 'scheduled')} className="hidden" />
                            {{scheduled:'待上', present:'已到', leave:'请假', absent:'缺席'}[status]}
                        </label>
                    ))}
                </div>
              </div>
              <div><label className="block text-xs font-bold text-gray-500 dark:text-gray-400 mb-1">本堂课备注</label><input name="notes" defaultValue={modalState.existingClass?.notes} className="w-full border dark:border-gray-600 rounded-lg p-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none dark:bg-gray-700 dark:text-white" placeholder="例如：今天要练反手..." /></div>
              <div className="flex gap-3 pt-2">
                {modalState.existingClass && <button type="button" onClick={handleDeleteClass} className="flex-1 py-2.5 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-300 rounded-lg text-sm font-bold hover:bg-red-200 dark:hover:bg-red-900/50">删除记录</button>}
                <button type="submit" disabled={students.length === 0} className="flex-[2] py-2.5 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-200 dark:shadow-none disabled:opacity-50">保存</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Dialog */}
      {confirmDialog.isOpen && (
            <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-sm w-full p-6 scale-100 animate-in zoom-in-95 duration-200">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-4 text-red-600 dark:text-red-400"><AlertTriangle size={24} /></div>
                        <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">{confirmDialog.title}</h3>
                        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">{confirmDialog.message}</p>
                        <div className="flex gap-3 w-full">
                            <button onClick={closeConfirm} disabled={confirmDialog.isLoading} className="flex-1 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors">取消</button>
                            <button onClick={confirmDialog.onConfirm} disabled={confirmDialog.isLoading} className="flex-1 py-2.5 bg-red-600 text-white font-bold rounded-xl hover:bg-red-700 shadow-lg shadow-red-200 dark:shadow-none transition-all active:scale-95 flex items-center justify-center">{confirmDialog.isLoading ? '处理中...' : '确认'}</button>
                        </div>
                    </div>
                </div>
            </div>
        )}

    </div>
  );
}