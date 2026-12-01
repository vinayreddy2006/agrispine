import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { format } from 'date-fns';
import { MapPin, IndianRupee, List, TableProperties, Download } from 'lucide-react';
import Card from '../../../components/ui/Card';
import WorkHistoryDetailsModal from '../components/WorkHistoryDetailsModal';
import { exportToPDF } from '../../../utils/ReportExport';

const MyHistory = ({ records, currentUserMember, group }) => {
    const { t } = useTranslation();
    const [selectedRecord, setSelectedRecord] = useState(null);
    const [viewMode, setViewMode] = useState('list');

    // Filter to only records where this member was present
    const myRecords = records.filter(r => r.attendance.includes(currentUserMember?._id));

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3">
                <div className="flex flex-wrap items-center gap-3">
                    <h3 className="text-xl font-bold text-slate-800 dark:text-white">{t('groups.my_work_history', 'My Work History')}</h3>
                    <div className="flex bg-slate-100 dark:bg-slate-800/80 p-1 rounded-xl border border-slate-200/60 dark:border-slate-700/60 shrink-0">
                        <button
                            onClick={() => setViewMode('list')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                                viewMode === 'list'
                                    ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                        >
                            <List className="w-4 h-4 shrink-0" />
                            <span>{t('groups.card_view', 'Card View')}</span>
                        </button>
                        <button
                            onClick={() => setViewMode('table')}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                                viewMode === 'table'
                                    ? 'bg-white dark:bg-slate-700 shadow-sm text-emerald-600 dark:text-emerald-400'
                                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
                            }`}
                        >
                            <TableProperties className="w-4 h-4 shrink-0" />
                            <span>{t('groups.table_view', 'Table View')}</span>
                        </button>
                    </div>
                </div>
                {myRecords.length > 0 && (
                    <button
                        onClick={() => exportToPDF(myRecords, `${group?.name || 'WorkGroup'}_My_History`)}
                        className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold rounded-xl flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors text-sm"
                    >
                        <Download className="w-4 h-4 shrink-0" /> {t('groups.export_pdf', 'PDF')}
                    </button>
                )}
            </div>
            
            {myRecords.length === 0 ? (
                <div className="text-center py-12 text-slate-500">
                    {t('groups.no_my_work_history', 'No work history found for you in this group.')}
                </div>
            ) : viewMode === 'list' ? (
                <div className="grid gap-4">
                    {myRecords.map(record => {
                        const isSettled = record.settledMembers?.includes(currentUserMember?._id);
                        
                        return (
                            <Card 
                                key={record._id} 
                                onClick={() => setSelectedRecord(record)}
                                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-l-4 border-l-transparent hover:border-l-green-500 transition-all cursor-pointer hover:shadow-md"
                            >
                                <div>
                                    <div className="flex items-center gap-3 mb-2">
                                        <span className="font-bold text-lg text-slate-800 dark:text-white">{format(new Date(record.date), 'dd MMM yyyy')}</span>
                                        <span className={`px-2 py-1 text-xs font-bold rounded-full ${isSettled ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                            {isSettled ? 'PAID' : 'PENDING'}
                                        </span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                                        <span className="flex items-center gap-1"><MapPin className="w-4 h-4" /> {record.landOwnerName}'s Farm</span>
                                        <span>•</span>
                                        <span className="font-medium text-green-600 dark:text-green-400">{record.activityType} ({record.crop})</span>
                                        <span>•</span>
                                        <span>Group Size: {record.attendance.length}</span>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-sm text-slate-500 mb-1">My Earning</p>
                                    <p className="text-2xl font-bold text-green-600 dark:text-green-400 flex items-center justify-end">
                                        <IndianRupee className="w-5 h-5" /> {Math.round(record.wagePerPerson)}
                                    </p>
                                </div>
                            </Card>
                        );
                    })}
                </div>
            ) : (
                <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                                <tr>
                                    <th className="px-4 py-3 whitespace-nowrap">{t('groups.col_date', 'Date')}</th>
                                    <th className="px-4 py-3 whitespace-nowrap">{t('groups.col_landowner', 'Landowner')}</th>
                                    <th className="px-4 py-3 whitespace-nowrap">{t('groups.col_activity', 'Crop / Activity')}</th>
                                    <th className="px-4 py-3 whitespace-nowrap text-right">{t('groups.col_acres', 'Acres')}</th>
                                    <th className="px-4 py-3 whitespace-nowrap text-right">{t('groups.col_my_earning', 'My Earning')}</th>
                                    <th className="px-4 py-3 whitespace-nowrap text-center">{t('groups.col_status', 'Status')}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                                {myRecords.map(record => {
                                    const isSettled = record.settledMembers?.includes(currentUserMember?._id);
                                    return (
                                        <tr
                                            key={record._id}
                                            onClick={() => setSelectedRecord(record)}
                                            className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                                        >
                                            <td className="px-4 py-3 font-medium text-slate-800 dark:text-white whitespace-nowrap">
                                                {format(new Date(record.date), 'dd MMM yyyy')}
                                            </td>
                                            <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                {record.landOwnerName}
                                            </td>
                                            <td className="px-4 py-3 text-green-600 dark:text-green-400 font-medium whitespace-nowrap">
                                                {record.activityType} ({record.crop})
                                            </td>
                                            <td className="px-4 py-3 text-right text-slate-600 dark:text-slate-400 whitespace-nowrap">
                                                {record.acres}
                                            </td>
                                            <td className="px-4 py-3 text-right font-bold text-green-600 dark:text-green-400 whitespace-nowrap">
                                                ₹{Math.round(record.wagePerPerson)}
                                            </td>
                                            <td className="px-4 py-3 text-center whitespace-nowrap">
                                                <span className={`px-2 py-1 text-xs font-bold rounded-full ${isSettled ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                                                    {isSettled ? 'PAID' : 'PENDING'}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </Card>
            )}

            {selectedRecord && (
                <WorkHistoryDetailsModal 
                    record={selectedRecord} 
                    group={group} 
                    onClose={() => setSelectedRecord(null)} 
                />
            )}
        </div>
    );
};

export default MyHistory;
