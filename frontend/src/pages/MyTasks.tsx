import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { 
  ClipboardList, Search, Filter, Plus, 
  ChevronRight, MoreVertical, Calendar, 
  AlertCircle, CheckCircle2, Clock, X, Loader2, Edit, Trash2, CheckCircle
} from 'lucide-react';
import { workflowService, userService } from '../services/api';

const MyTasks: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [editingTask, setEditingTask] = useState<any>(null);
  
  // Selected task for side sheet details view
  const [selectedTask, setSelectedTask] = useState<any>(null);

  // Modal Temp states for new tasks
  const [tempDescription, setTempDescription] = useState('');
  const [tempLinks, setTempLinks] = useState<any[]>([]);
  const [tempDocuments, setTempDocuments] = useState<any[]>([]);
  const [tempAssignees, setTempAssignees] = useState<any[]>([]);
  
  // Search state for assignees dropdown
  const [assigneeSearch, setAssigneeSearch] = useState('');
  const [newLinkName, setNewLinkName] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  
  const [newTask, setNewTask] = useState({ 
    name: '', 
    priority: 'MEDIUM', 
    deadline: '',
    status: 'В работе'
  });

  const fetchTasks = useCallback(() => {
    setLoading(true);
    workflowService.getTasks().then(res => {
      setTasks(res.data);
      
      // Auto open task if taskId param is present!
      const paramTaskId = searchParams.get('taskId');
      const paramTaskType = searchParams.get('taskType') || 'personal';
      if (paramTaskId) {
        const matchingTask = res.data.find((t: any) => 
          String(t.id) === String(paramTaskId) && t.type === paramTaskType
        );
        if (matchingTask) {
          setSelectedTask(matchingTask);
        }
      } else if (selectedTask) {
        const fresh = res.data.find((t: any) => t.id === selectedTask.id && t.type === selectedTask.type);
        if (fresh) setSelectedTask(fresh);
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [selectedTask, searchParams]);

  useEffect(() => {
    fetchTasks();
    userService.list().then(res => setUsers(res.data)).catch(console.error);
  }, []);

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTask.name.trim()) return;

    try {
      if (editingTask) {
        // Edit mode
        await workflowService.updateTask(editingTask.id, {
          name: newTask.name,
          priority: newTask.priority,
          due_date: newTask.deadline,
          status: newTask.status,
          description: tempDescription,
          links: tempLinks,
          documents: tempDocuments,
          assignees: tempAssignees
        });
      } else {
        // Create mode
        await workflowService.createTask({ 
          name: newTask.name,
          priority: newTask.priority,
          due_date: newTask.deadline,
          description: tempDescription,
          links: tempLinks,
          documents: tempDocuments,
          assignees: tempAssignees
        });
      }
      
      // Dispatch custom event to update Sidebar and Header notification counters!
      window.dispatchEvent(new Event('notifications-updated'));
      
      setNewTask({ name: '', priority: 'MEDIUM', deadline: '', status: 'В работе' });
      setTempDescription('');
      setTempLinks([]);
      setTempDocuments([]);
      setTempAssignees([]);
      setEditingTask(null);
      setShowTaskModal(false);
      fetchTasks();
    } catch (err) {
      console.error(err);
      alert('Не удалось сохранить задачу');
    }
  };

  const handleEditClick = (task: any) => {
    if (task.type === 'system') {
      alert('Системные задачи согласования редактируются через карточку проекта.');
      return;
    }
    setEditingTask(task);
    setNewTask({
      name: task.name,
      priority: task.priority,
      deadline: task.due === 'Не задано' || task.due === '---' ? '' : task.due.split('.').reverse().join('-'),
      status: task.status
    });
    setTempDescription(task.description || '');
    setTempLinks(task.links || []);
    setTempDocuments(task.documents || []);
    setTempAssignees(task.assignees || []);
    setShowTaskModal(true);
  };

  const handleDeleteTask = async (id: number, type: string) => {
    if (!window.confirm('Вы уверены, что хотите удалить эту задачу?')) return;
    try {
      await workflowService.deleteTask(id, type);
      if (selectedTask && selectedTask.id === id && selectedTask.type === type) {
        setSelectedTask(null);
      }
      fetchTasks();
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.error(err);
      alert('Не удалось удалить задачу');
    }
  };

  const handleToggleComplete = async (task: any) => {
    if (task.type === 'system') {
      alert('Системные задачи согласования выполняются путем утверждения в карточке проекта.');
      return;
    }
    const nextStatus = task.status === 'Завершено' ? 'В работе' : 'Завершено';
    try {
      await workflowService.updateTask(task.id, { status: nextStatus });
      fetchTasks();
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.error(err);
      alert('Не удалось переключить статус задачи');
    }
  };

  // Detail Sheet updates
  const handleUpdateTaskDetail = async (fields: any) => {
    if (!selectedTask || selectedTask.type === 'system') return;
    try {
      // Update selectedTask state locally
      const updated = { ...selectedTask, ...fields };
      setSelectedTask(updated);

      // Map parameters
      const apiPayload: any = {};
      if ('name' in fields) apiPayload.name = fields.name;
      if ('due' in fields) apiPayload.due_date = fields.due;
      if ('priority' in fields) apiPayload.priority = fields.priority;
      if ('status' in fields) apiPayload.status = fields.status;
      if ('description' in fields) apiPayload.description = fields.description;
      if ('links' in fields) apiPayload.links = fields.links;
      if ('documents' in fields) apiPayload.documents = fields.documents;
      if ('assignees' in fields) apiPayload.assignees = fields.assignees;

      await workflowService.updateTask(selectedTask.id, apiPayload);
      
      // Update parent list
      workflowService.getTasks().then(res => {
        setTasks(res.data);
      });
      window.dispatchEvent(new Event('notifications-updated'));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddLink = () => {
    if (!newLinkName.trim() || !newLinkUrl.trim()) return;
    const nextLinks = [...(selectedTask.links || []), { name: newLinkName, url: newLinkUrl }];
    handleUpdateTaskDetail({ links: nextLinks });
    setNewLinkName('');
    setNewLinkUrl('');
  };

  const handleRemoveLink = (index: number) => {
    const nextLinks = (selectedTask.links || []).filter((_: any, i: number) => i !== index);
    handleUpdateTaskDetail({ links: nextLinks });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const nextDocs = [...(selectedTask.documents || []), { name: file.name, size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`, url: '#' }];
    handleUpdateTaskDetail({ documents: nextDocs });
  };

  const handleRemoveDoc = (index: number) => {
    const nextDocs = (selectedTask.documents || []).filter((_: any, i: number) => i !== index);
    handleUpdateTaskDetail({ documents: nextDocs });
  };

  // Temp Links / Documents handlers for Creation modal
  const handleAddTempLink = () => {
    if (!newLinkName.trim() || !newLinkUrl.trim()) return;
    setTempLinks([...tempLinks, { name: newLinkName, url: newLinkUrl }]);
    setNewLinkName('');
    setNewLinkUrl('');
  };

  const handleRemoveTempLink = (idx: number) => {
    setTempLinks(tempLinks.filter((_, i) => i !== idx));
  };

  const handleTempFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setTempDocuments([...tempDocuments, { name: file.name, size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`, url: '#' }]);
  };

  const handleRemoveTempDoc = (idx: number) => {
    setTempDocuments(tempDocuments.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-8 pb-12 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <section className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-enterprise-navy uppercase tracking-widest">Мои задачи</h1>
          <p className="text-sm text-slate-500 mt-1 font-medium">Персональный список задач и операционное планирование</p>
        </div>
        <button 
          onClick={() => {
            setEditingTask(null);
            setNewTask({ name: '', priority: 'MEDIUM', deadline: '', status: 'В работе' });
            setTempDescription('');
            setTempLinks([]);
            setTempDocuments([]);
            setTempAssignees([]);
            setAssigneeSearch('');
            setShowTaskModal(true);
          }}
          className="px-6 py-3 bg-blue-600 text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center gap-2 hover:bg-blue-700 transition-all shadow-lg shadow-blue-200 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Добавить задачу
        </button>
      </section>

      {/* Task Modal */}
      {showTaskModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl w-full max-w-lg p-8 shadow-2xl border border-slate-100 space-y-5 animate-in zoom-in duration-200 max-h-[90vh] overflow-y-auto">
               <div className="flex justify-between items-center border-b border-slate-100 pb-4">
                 <h2 className="text-xs font-black text-enterprise-navy uppercase tracking-widest">
                   {editingTask ? 'Редактировать задачу' : 'Новая задача'}
                 </h2>
                 <button 
                   onClick={() => { setShowTaskModal(false); setEditingTask(null); }} 
                   className="text-slate-400 hover:text-enterprise-navy p-1 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                 >
                   <X className="w-5 h-5" />
                 </button>
               </div>
               <form onSubmit={handleSaveTask} className="space-y-4">
                  <div>
                     <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">Наименование задачи</label>
                     <input 
                       autoFocus
                       type="text" 
                       value={newTask.name}
                       onChange={(e) => setNewTask({...newTask, name: e.target.value})}
                       placeholder="Например: Подготовить отчет по CAPEX" 
                       className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs text-enterprise-navy font-bold focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-slate-300 focus:outline-none" 
                     />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-4">
                     <div>
                         <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">Приоритет</label>
                         <select 
                           value={newTask.priority}
                           onChange={(e) => setNewTask({...newTask, priority: e.target.value})}
                           className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs text-enterprise-navy font-bold focus:ring-2 focus:ring-blue-500/20 transition-all focus:outline-none"
                         >
                            <option value="LOW">Низкий</option>
                            <option value="MEDIUM">Средний</option>
                            <option value="HIGH">Высокий</option>
                            <option value="URGENT">Срочный</option>
                         </select>
                     </div>
                     <div>
                         <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">Дедлайн</label>
                         <input 
                           type="date" 
                           value={newTask.deadline}
                           onChange={(e) => setNewTask({...newTask, deadline: e.target.value})}
                           className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs text-enterprise-navy font-bold focus:ring-2 focus:ring-blue-500/20 transition-all focus:outline-none" 
                         />
                     </div>
                  </div>

                  {editingTask && (
                     <div>
                         <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">Статус</label>
                         <select 
                           value={newTask.status}
                           onChange={(e) => setNewTask({...newTask, status: e.target.value})}
                           className="w-full px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs text-enterprise-navy font-bold focus:ring-2 focus:ring-blue-500/20 transition-all focus:outline-none"
                         >
                            <option value="В работе">В работе</option>
                            <option value="Ожидание">Ожидание</option>
                            <option value="Завершено">Завершено</option>
                            <option value="Просрочено">Просрочено</option>
                         </select>
                     </div>
                  )}

                  {/* Assignees selector */}
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">Ответственные</label>
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {tempAssignees.map((user, idx) => (
                          <span key={idx} className="inline-flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded-lg text-[10px] font-bold">
                            {user.full_name}
                            <button
                              type="button"
                              onClick={() => setTempAssignees(tempAssignees.filter(a => a.id !== user.id))}
                              className="text-blue-500 hover:text-rose-600 transition-colors font-black ml-0.5"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="Поиск ответственного..."
                          value={assigneeSearch}
                          onChange={(e) => setAssigneeSearch(e.target.value)}
                          className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs font-medium focus:outline-none placeholder:text-slate-300"
                        />
                        {assigneeSearch && (
                          <div className="absolute left-0 right-0 mt-1 max-h-32 overflow-y-auto bg-white border border-slate-100 shadow-xl rounded-xl z-20 divide-y divide-slate-50">
                            {users
                              .filter(u => u.full_name.toLowerCase().includes(assigneeSearch.toLowerCase()) || u.email.toLowerCase().includes(assigneeSearch.toLowerCase()))
                              .filter(u => !tempAssignees.some(a => a.id === u.id))
                              .map(user => (
                                <button
                                  type="button"
                                  key={user.id}
                                  onClick={() => {
                                    setTempAssignees([...tempAssignees, { id: user.id, full_name: user.full_name, email: user.email }]);
                                    setAssigneeSearch('');
                                  }}
                                  className="w-full text-left px-3 py-2 text-xs font-bold text-enterprise-navy hover:bg-slate-50"
                                >
                                  {user.full_name}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5 block">Описание задачи</label>
                    <textarea 
                      rows={3}
                      value={tempDescription}
                      onChange={(e) => setTempDescription(e.target.value)}
                      placeholder="Подробное описание задачи, прикрепите заметки или цели..." 
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs text-enterprise-navy font-bold focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-slate-300 focus:outline-none resize-none" 
                    />
                  </div>

                  {/* Temp Links builder */}
                  <div>
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1 block">Ссылки</label>
                    <div className="flex gap-2 mb-2">
                      <input
                        type="text"
                        placeholder="Название"
                        value={newLinkName}
                        onChange={(e) => setNewLinkName(e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-xs"
                      />
                      <input
                        type="text"
                        placeholder="URL"
                        value={newLinkUrl}
                        onChange={(e) => setNewLinkUrl(e.target.value)}
                        className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-100 rounded-lg text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddTempLink}
                        className="px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-black text-[10px] uppercase"
                      >
                        Добавить
                      </button>
                    </div>
                    <div className="space-y-1.5 max-h-24 overflow-y-auto">
                      {tempLinks.map((link, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-lg text-xs">
                          <span className="truncate max-w-[200px] font-bold text-enterprise-navy">{link.name}: {link.url}</span>
                          <button type="button" onClick={() => handleRemoveTempLink(idx)} className="text-rose-600 font-bold hover:underline">Удалить</button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Temp Documents builder */}
                  <div>
                    <div className="flex justify-between items-center mb-1">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block">Документы</label>
                      <label className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-enterprise-navy rounded-lg font-black text-[10px] uppercase cursor-pointer">
                        Загрузить
                        <input
                          type="file"
                          className="hidden"
                          onChange={handleTempFileUpload}
                        />
                      </label>
                    </div>
                    <div className="space-y-1.5 max-h-24 overflow-y-auto">
                      {tempDocuments.map((doc, idx) => (
                        <div key={idx} className="flex justify-between items-center bg-slate-50 p-2 rounded-lg text-xs">
                          <span className="truncate max-w-[200px] font-bold text-enterprise-navy">{doc.name} ({doc.size})</span>
                          <button type="button" onClick={() => handleRemoveTempDoc(idx)} className="text-rose-600 font-bold hover:underline">Удалить</button>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2 border-t border-slate-100 mt-2">
                     <button 
                       type="button" 
                       onClick={() => { setShowTaskModal(false); setEditingTask(null); }} 
                       className="flex-1 py-3 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-slate-50 rounded-xl transition-all border border-slate-100 cursor-pointer"
                     >
                       Отмена
                     </button>
                     <button 
                       type="submit" 
                       className="flex-1 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-blue-200 cursor-pointer"
                     >
                       {editingTask ? 'Сохранить' : 'Создать'}
                     </button>
                  </div>
               </form>
            </div>
        </div>
      )}

      {/* Task List */}
      <div className="card overflow-hidden border border-slate-100 shadow-sm bg-white rounded-2xl">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-4">
             <Loader2 className="w-10 h-10 text-blue-600 animate-spin" />
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Получение списка задач...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  <th className="py-4 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center w-16">Вып.</th>
                  <th className="py-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center w-16">ID</th>
                  <th className="py-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Наименование задачи</th>
                  <th className="py-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center w-24">Исполнители</th>
                  <th className="py-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Проект</th>
                  <th className="py-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Срок исполнения</th>
                  <th className="py-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Приоритет</th>
                  <th className="py-4 px-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Статус</th>
                  <th className="py-4 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center w-24">Действия</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((task) => (
                  <tr key={`${task.type}-${task.id}`} className="hover:bg-slate-50/30 transition-colors group">
                    <td className="py-4 px-6 text-center">
                      <button 
                        onClick={() => handleToggleComplete(task)}
                        disabled={task.type === 'system'}
                        className={`p-1 rounded-lg transition-all ${
                          task.type === 'system' ? 'opacity-40 cursor-not-allowed' : 'cursor-pointer hover:bg-slate-100'
                        } ${
                          task.status === 'Завершено' ? 'text-emerald-500' : 'text-slate-300 hover:text-emerald-500'
                        }`}
                        title={task.type === 'system' ? 'Системная задача' : task.status === 'Завершено' ? 'Вернуть в работу' : 'Отметить как выполненную'}
                      >
                        <CheckCircle className={`w-5 h-5 ${task.status === 'Завершено' ? 'fill-emerald-50' : ''}`} />
                      </button>
                    </td>
                    <td onClick={() => setSelectedTask(task)} className="cursor-pointer py-4 px-4 text-center text-[10px] font-black text-slate-400 font-mono">{task.display_id || task.id}</td>
                    <td onClick={() => setSelectedTask(task)} className="cursor-pointer py-4 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full shrink-0 ${
                          task.status === 'Завершено' ? 'bg-emerald-500' : 
                          task.status === 'Просрочено' ? 'bg-rose-500 animate-pulse' : 
                          task.status === 'Ожидание' ? 'bg-amber-400' : 'bg-blue-500'
                        }`} />
                        <span className={`font-bold text-sm text-enterprise-navy group-hover:text-blue-600 transition-colors ${
                          task.status === 'Завершено' ? 'line-through text-slate-400 group-hover:text-slate-400' : ''
                        }`}>{task.name}</span>
                      </div>
                    </td>
                    <td onClick={() => setSelectedTask(task)} className="cursor-pointer py-4 px-4 text-center">
                      <div className="flex -space-x-2 overflow-hidden justify-center">
                        {(task.assignees || []).slice(0, 3).map((user: any, i: number) => {
                          const initials = user.full_name ? user.full_name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2) : 'U';
                          return (
                            <div 
                              key={i} 
                              className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 border-2 border-white text-[10px] font-black text-enterprise-navy font-mono" 
                              title={user.full_name}
                            >
                              {initials}
                            </div>
                          );
                        })}
                        {(task.assignees || []).length > 3 && (
                          <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-200 border-2 border-white text-[9px] font-black text-slate-600 font-mono">
                            +{(task.assignees || []).length - 3}
                          </div>
                        )}
                        {(!task.assignees || task.assignees.length === 0) && (
                          <span className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">---</span>
                        )}
                      </div>
                    </td>
                    <td onClick={() => setSelectedTask(task)} className="cursor-pointer py-4 px-4">
                      {task.project_id ? (
                        <Link 
                          to={`/projects/${task.project_id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-blue-600 hover:text-blue-800 hover:underline font-black text-[9px] uppercase tracking-widest block"
                        >
                          {task.project_code}
                        </Link>
                      ) : (
                        <span className="text-slate-400 font-black text-[9px] uppercase tracking-widest block">{task.project_code}</span>
                      )}
                      <p className="text-[9px] text-slate-400 font-bold truncate max-w-[120px]">{task.project}</p>
                    </td>
                    <td onClick={() => setSelectedTask(task)} className={`cursor-pointer py-4 px-4 font-bold text-xs ${task.status === 'Просрочено' ? 'text-rose-600' : 'text-slate-500'}`}>
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 opacity-60" />
                        {task.due}
                      </div>
                    </td>
                    <td onClick={() => setSelectedTask(task)} className="cursor-pointer py-4 px-4">
                      <span className={`px-2.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest ${
                        task.priority === 'HIGH' || task.priority === 'URGENT' ? 'bg-rose-50 text-rose-600 border border-rose-100' :
                        task.priority === 'MEDIUM' ? 'bg-amber-50 text-amber-600 border border-amber-100' : 
                        'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      }`}>
                        {task.priority === 'HIGH' || task.priority === 'URGENT' ? 'Высокий' : 
                         task.priority === 'MEDIUM' ? 'Средний' : 'Низкий'}
                      </span>
                    </td>
                    <td onClick={() => setSelectedTask(task)} className="cursor-pointer py-4 px-4">
                       <span className={`px-2.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest ${
                         task.status === 'Завершено' ? 'bg-emerald-100 text-emerald-700' :
                         task.status === 'Просрочено' ? 'bg-rose-100 text-rose-700 animate-pulse' :
                         task.status === 'Ожидание' ? 'bg-amber-100 text-amber-700' :
                         'bg-blue-100 text-blue-700'
                       }`}>
                         {task.status}
                       </span>
                    </td>
                    <td className="py-4 px-6 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleEditClick(task); }}
                          disabled={task.type === 'system'}
                          className={`p-1.5 rounded-lg transition-all ${
                            task.type === 'system' ? 'text-slate-200 cursor-not-allowed' : 'text-slate-400 hover:text-blue-600 hover:bg-blue-50 cursor-pointer'
                          }`}
                          title="Редактировать задачу"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleDeleteTask(task.id, task.type); }}
                          className="p-1.5 rounded-lg transition-all text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Удалить задачу"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {tasks.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-20 text-center">
                      <div className="flex flex-col items-center gap-3 opacity-20">
                        <ClipboardList className="w-12 h-12" />
                        <p className="text-xs font-black uppercase tracking-widest text-slate-500">Задач не найдено</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sliding Sheet Panel */}
      {selectedTask && (
        <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-xs z-50 flex justify-end animate-in fade-in duration-200">
          {/* Backdrop Click */}
          <div className="absolute inset-0" onClick={() => { setSelectedTask(null); setSearchParams({}); }} />
          
          <div className="relative w-full max-w-lg bg-white h-full shadow-2xl flex flex-col z-10 border-l border-slate-100 animate-in slide-in-from-right duration-300">
            {/* Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black text-slate-400 font-mono bg-slate-100 px-2 py-1 rounded">
                  {selectedTask.display_id || selectedTask.id}
                </span>
                <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2 py-1 rounded">
                  {selectedTask.type === 'system' ? 'Согласование' : 'Личная задача'}
                </span>
              </div>
              <button 
                onClick={() => { setSelectedTask(null); setSearchParams({}); }}
                className="text-slate-400 hover:text-enterprise-navy p-1 hover:bg-slate-200 rounded-xl transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Task Title */}
              <div>
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 block">Наименование задачи</label>
                {selectedTask.type === 'system' ? (
                  <h3 className="text-lg font-black text-enterprise-navy leading-snug">{selectedTask.name}</h3>
                ) : (
                  <input
                    type="text"
                    value={selectedTask.name}
                    onChange={(e) => handleUpdateTaskDetail({ name: e.target.value })}
                    className="w-full text-base font-black text-enterprise-navy bg-transparent border-b border-transparent hover:border-slate-200 focus:border-blue-500 py-1 focus:outline-none transition-all"
                  />
                )}
              </div>

              {/* Grid Properties */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Статус</label>
                  {selectedTask.type === 'system' ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest bg-blue-100 text-blue-700">
                      {selectedTask.status}
                    </span>
                  ) : (
                    <select
                      value={selectedTask.status}
                      onChange={(e) => handleUpdateTaskDetail({ status: e.target.value })}
                      className="bg-white border border-slate-100 rounded-lg px-2.5 py-1 text-xs font-bold text-enterprise-navy focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="В работе">В работе</option>
                      <option value="Ожидание">Ожидание</option>
                      <option value="Завершено">Завершено</option>
                      <option value="Просрочено">Просрочено</option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Приоритет</label>
                  {selectedTask.type === 'system' ? (
                    <span className="px-2.5 py-0.5 rounded text-[8px] font-black uppercase tracking-widest bg-amber-50 text-amber-600 border border-amber-100">
                      {selectedTask.priority}
                    </span>
                  ) : (
                    <select
                      value={selectedTask.priority}
                      onChange={(e) => handleUpdateTaskDetail({ priority: e.target.value })}
                      className="bg-white border border-slate-100 rounded-lg px-2.5 py-1 text-xs font-bold text-enterprise-navy focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="LOW">Низкий</option>
                      <option value="MEDIUM">Средний</option>
                      <option value="HIGH">Высокий</option>
                      <option value="URGENT">Срочный</option>
                    </select>
                  )}
                </div>

                <div className="col-span-2 pt-2 border-t border-slate-100 grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Срок исполнения</label>
                    {selectedTask.type === 'system' ? (
                      <span className="text-xs font-bold text-slate-600">{selectedTask.due}</span>
                    ) : (
                      <input
                        type="date"
                        value={selectedTask.due === 'Не задано' || selectedTask.due === '---' ? '' : selectedTask.due.split('.').reverse().join('-')}
                        onChange={(e) => handleUpdateTaskDetail({ due: e.target.value ? e.target.value.split('-').reverse().join('.') : 'Не задано' })}
                        className="bg-white border border-slate-100 rounded-lg px-2.5 py-1 text-xs font-bold text-enterprise-navy focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    )}
                  </div>

                  <div>
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 block">Проект</label>
                    {selectedTask.project_id ? (
                      <Link 
                        to={`/projects/${selectedTask.project_id}`}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 hover:underline uppercase tracking-widest block"
                      >
                        {selectedTask.project_code}
                      </Link>
                    ) : (
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-widest block">{selectedTask.project_code}</span>
                    )}
                    <span className="text-[10px] font-bold text-slate-400 truncate block max-w-[200px]">{selectedTask.project}</span>
                  </div>
                </div>
              </div>

              {/* Assignees Section */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Ответственные</label>
                {selectedTask.type === 'system' ? (
                  <div className="flex flex-wrap gap-2">
                    {(selectedTask.assignees || []).map((user: any, idx: number) => (
                      <span key={idx} className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 text-enterprise-navy rounded-xl text-xs font-bold">
                        {user.full_name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {(selectedTask.assignees || []).map((user: any, idx: number) => (
                        <span key={idx} className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded-xl text-xs font-bold">
                          {user.full_name}
                          <button
                            onClick={() => {
                              const nextAssignees = selectedTask.assignees.filter((a: any) => a.id !== user.id);
                              handleUpdateTaskDetail({ assignees: nextAssignees });
                            }}
                            className="hover:text-rose-600 transition-colors cursor-pointer font-black ml-0.5 text-xs"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                    
                    {/* Add Assignee Dropdown */}
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Назначить ответственного..."
                        value={assigneeSearch}
                        onChange={(e) => setAssigneeSearch(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-100 rounded-xl text-xs font-medium focus:outline-none"
                      />
                      {assigneeSearch && (
                        <div className="absolute left-0 right-0 mt-1 max-h-32 overflow-y-auto bg-white border border-slate-100 shadow-xl rounded-xl z-20 divide-y divide-slate-50">
                          {users
                            .filter(u => u.full_name.toLowerCase().includes(assigneeSearch.toLowerCase()) || u.email.toLowerCase().includes(assigneeSearch.toLowerCase()))
                            .filter(u => !(selectedTask.assignees || []).some((a: any) => a.id === u.id))
                            .map(user => (
                              <button
                                type="button"
                                key={user.id}
                                onClick={() => {
                                  const nextAssignees = [...(selectedTask.assignees || []), { id: user.id, full_name: user.full_name, email: user.email }];
                                  handleUpdateTaskDetail({ assignees: nextAssignees });
                                  setAssigneeSearch('');
                                }}
                                className="w-full text-left px-3 py-2 text-xs font-bold text-enterprise-navy hover:bg-slate-50"
                              >
                                {user.full_name}
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Подробное описание</label>
                {selectedTask.type === 'system' ? (
                  <p className="text-xs text-slate-600 bg-slate-50 p-4 rounded-xl leading-relaxed border border-slate-100">
                    {selectedTask.description}
                  </p>
                ) : (
                  <textarea
                    rows={6}
                    value={selectedTask.description || ''}
                    onChange={(e) => handleUpdateTaskDetail({ description: e.target.value })}
                    placeholder="Добавьте подробное описание задачи, прикрепите требования или важные заметки..."
                    className="w-full p-4 bg-slate-50 border border-slate-100 rounded-xl text-xs text-enterprise-navy font-medium leading-relaxed focus:ring-2 focus:ring-blue-500/20 transition-all placeholder:text-slate-300 focus:outline-none resize-none"
                  />
                )}
              </div>

              {/* Links Section */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Полезные ссылки</label>
                
                {/* Add Link Form */}
                {selectedTask.type !== 'system' && (
                  <div className="flex gap-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <input
                      type="text"
                      placeholder="Название (например: ТЗ)"
                      value={newLinkName}
                      onChange={(e) => setNewLinkName(e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:outline-none"
                    />
                    <input
                      type="text"
                      placeholder="URL (https://...)"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      className="flex-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddLink}
                      className="px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-black text-[10px] uppercase tracking-widest transition-all cursor-pointer"
                    >
                      Добавить
                    </button>
                  </div>
                )}

                {/* Links List */}
                <div className="space-y-2">
                  {(selectedTask.links || []).map((link: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 bg-white border border-slate-100 rounded-xl hover:bg-slate-50/50 transition-colors">
                      <a
                        href={link.url.startsWith('http') ? link.url : `https://${link.url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1.5"
                      >
                        <span className="text-slate-700 font-bold">{link.name}:</span>
                        {link.url}
                      </a>
                      {selectedTask.type !== 'system' && (
                        <button
                          onClick={() => handleRemoveLink(idx)}
                          className="text-slate-300 hover:text-rose-600 p-1 rounded transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {(!selectedTask.links || selectedTask.links.length === 0) && (
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center py-2">Нет прикрепленных ссылок</p>
                  )}
                </div>
              </div>

              {/* Documents Section */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex justify-between items-center">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Прикрепленные документы</label>
                  {selectedTask.type !== 'system' && (
                    <label className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-enterprise-navy rounded-lg font-black text-[10px] uppercase tracking-widest transition-all cursor-pointer inline-flex items-center gap-1">
                      <Plus className="w-3.5 h-3.5" /> Загрузить
                      <input
                        type="file"
                        className="hidden"
                        onChange={handleFileUpload}
                      />
                    </label>
                  )}
                </div>

                {/* Documents List */}
                <div className="space-y-2">
                  {(selectedTask.documents || []).map((doc: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-2.5 bg-white border border-slate-100 rounded-xl hover:bg-slate-50/50 transition-colors">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 font-black text-[10px] uppercase">
                          {doc.name.split('.').pop() || 'doc'}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-enterprise-navy">{doc.name}</p>
                          <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{doc.size}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {selectedTask.type !== 'system' && (
                          <button
                            onClick={() => handleRemoveDoc(idx)}
                            className="text-slate-300 hover:text-rose-600 p-1 rounded transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {(!selectedTask.documents || selectedTask.documents.length === 0) && (
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest text-center py-2">Нет прикрепленных документов</p>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex flex-col gap-3">
              {selectedTask.project_id && (
                <button 
                  onClick={() => navigate(`/projects/${selectedTask.project_id}?tab=approval`)}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-all shadow-lg shadow-blue-200 cursor-pointer flex items-center justify-center gap-2"
                >
                   {selectedTask.type === 'system' ? 'Перейти к согласованию' : 'Перейти к паспорту проекта'} <ChevronRight className="w-4 h-4" />
                </button>
              )}
              <div className="text-center">
                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                  {selectedTask.type === 'system' ? 'Просмотр системного задания' : 'Изменения сохраняются автоматически'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyTasks;
