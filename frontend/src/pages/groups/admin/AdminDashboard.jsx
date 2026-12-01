import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, ClipboardList, IndianRupee, LayoutDashboard, FileText } from 'lucide-react';

import AdminOverview from './AdminOverview';
import Members from './Members';
import WorkHistory from './WorkHistory';
import SettlementManagement from './SettlementManagement';
import Reports from './Reports';

const AdminDashboard = ({ group, analytics, records, isOwner, onUpdate }) => {
    const { t } = useTranslation();
    const [activeTab, setActiveTab] = useState('overview');

    const tabs = [
        { id: 'overview', label: t('groups.tab_overview', 'Group Overview'), icon: LayoutDashboard },
        { id: 'members', label: t('groups.tab_members', 'Members'), icon: Users },
        { id: 'work', label: t('groups.tab_work_history', 'Work History'), icon: ClipboardList },
        { id: 'settlements', label: t('groups.tab_settlements', 'Settlements'), icon: IndianRupee },
        { id: 'reports', label: t('groups.tab_reports', 'Reports'), icon: FileText },
    ];

    return (
        <div>
            {/* Tabs */}
            <div className="flex items-center overflow-x-auto hide-scrollbar gap-2 mb-6 p-1.5 bg-slate-100 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 transition-all flex-1 min-w-fit justify-center
                            ${activeTab === tab.id 
                                ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm ring-1 ring-slate-200/70 dark:ring-slate-600' 
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-700/40'}`}
                    >
                        <tab.icon className="w-4 h-4 shrink-0" />
                        <span>{tab.label}</span>
                    </button>
                ))}
            </div>

            {/* Content */}
            <div className="mt-6">
                {activeTab === 'overview' && (
                    <AdminOverview 
                        analytics={analytics} 
                        group={group} 
                        isOwner={isOwner} 
                        onUpdate={onUpdate} 
                    />
                )}
                {activeTab === 'members' && (
                    <Members 
                        group={group} 
                        onUpdate={onUpdate} 
                        isOwner={isOwner} 
                    />
                )}
                {activeTab === 'work' && (
                    <WorkHistory 
                        records={records} 
                        group={group} 
                        onUpdate={onUpdate} 
                    />
                )}
                {activeTab === 'settlements' && (
                    <SettlementManagement 
                        records={records} 
                        group={group} 
                        onUpdate={onUpdate} 
                    />
                )}
                {activeTab === 'reports' && (
                    <Reports 
                        records={records} 
                        group={group} 
                    />
                )}
            </div>
        </div>
    );
};

export default AdminDashboard;
