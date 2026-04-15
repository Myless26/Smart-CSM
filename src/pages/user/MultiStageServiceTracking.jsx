import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle,
  Clock,
  AlertCircle,
  Truck,
  Wrench,
  Phone,
  MapPin,
  Calendar,
  User,
  FileText,
  MessageSquare,
  ChevronRight,
  ChevronDown,
  Activity,
  Zap,
  Timer,
  Users
} from 'lucide-react';
import { supabase } from '../../utils/supabaseClient';
import { getCurrentUser } from '../../utils/auth';

const MultiStageServiceTracking = () => {
  const [serviceRequests, setServiceRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedRequests, setExpandedRequests] = useState(new Set());
  const [filterStatus, setFilterStatus] = useState('all');
  const [realTimeUpdates, setRealTimeUpdates] = useState(0);
  const currentUser = getCurrentUser();

  const serviceStages = [
    {
      key: 'submitted',
      label: 'Submitted',
      icon: FileText,
      color: 'blue',
      description: 'Request received and logged',
      estimatedTime: '0 min'
    },
    {
      key: 'acknowledged',
      label: 'Acknowledged',
      icon: MessageSquare,
      color: 'purple',
      description: 'Team has reviewed the request',
      estimatedTime: '15 min'
    },
    {
      key: 'dispatched',
      label: 'Dispatched',
      icon: Truck,
      color: 'amber',
      description: 'Technician en route to location',
      estimatedTime: '30 min'
    },
    {
      key: 'in_progress',
      label: 'In Progress',
      icon: Wrench,
      color: 'orange',
      description: 'Work being performed on-site',
      estimatedTime: '2-4 hours'
    },
    {
      key: 'quality_check',
      label: 'Quality Check',
      icon: CheckCircle,
      color: 'cyan',
      description: 'Final inspection and testing',
      estimatedTime: '30 min'
    },
    {
      key: 'completed',
      label: 'Completed',
      icon: CheckCircle,
      color: 'emerald',
      description: 'Service successfully completed',
      estimatedTime: 'Done'
    }
  ];

  useEffect(() => {
    fetchServiceRequests();

    // Set up real-time subscription
    const subscription = supabase
      .channel('service_request_updates')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'incidents',
        filter: 'user_id=eq.' + (currentUser?.id || '')
      }, (payload) => {
        console.log('Real-time update:', payload);
        setRealTimeUpdates(prev => prev + 1);
        fetchServiceRequests();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [filterStatus, currentUser]);

  const fetchServiceRequests = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('incidents')
        .select('*')
        .order('created_at', { ascending: false });

      if (currentUser?.role !== 'admin') {
        query = query.eq('user_id', currentUser?.id);
      }

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Enhanced data with stage tracking
      const enhancedData = data.map(request => ({
        ...request,
        currentStage: determineCurrentStage(request),
        stageHistory: generateStageHistory(request),
        estimatedCompletion: calculateEstimatedCompletion(request),
        technicianInfo: generateTechnicianInfo(request),
        realTimeLocation: generateRealTimeLocation(request)
      }));

      setServiceRequests(enhancedData);
    } catch (error) {
      console.error('Error fetching service requests:', error);
    } finally {
      setLoading(false);
    }
  };

  const determineCurrentStage = (request) => {
    if (request.status === 'Resolved') return 'completed';
    if (request.status === 'In Progress') return 'in_progress';
    if (request.assigned_to && !request.started_at) return 'dispatched';
    if (request.created_at && !request.acknowledged_at) return 'submitted';
    return 'acknowledged';
  };

  const generateStageHistory = (request) => {
    const history = [];
    const now = new Date();
    const created = new Date(request.created_at);

    // Always have submitted stage
    history.push({
      stage: 'submitted',
      completed: true,
      timestamp: request.created_at,
      notes: 'Service request submitted successfully'
    });

    // Simulate other stages based on status and timing
    if (request.status !== 'Open') {
      const acknowledgedTime = new Date(created.getTime() + 15 * 60000);
      history.push({
        stage: 'acknowledged',
        completed: true,
        timestamp: request.acknowledged_at || acknowledgedTime.toISOString(),
        notes: 'Request acknowledged by support team'
      });
    }

    if (request.assigned_to) {
      const dispatchedTime = new Date(created.getTime() + 30 * 60000);
      history.push({
        stage: 'dispatched',
        completed: true,
        timestamp: request.dispatched_at || dispatchedTime.toISOString(),
        notes: `Technician assigned: ${request.assigned_to}`
      });
    }

    if (request.status === 'In Progress') {
      const progressTime = new Date(created.getTime() + 60 * 60000);
      history.push({
        stage: 'in_progress',
        completed: true,
        timestamp: request.started_at || progressTime.toISOString(),
        notes: 'Work in progress at location'
      });
    }

    if (request.status === 'Resolved') {
      if (request.status === 'Resolved') {
        const completedTime = new Date(request.updated_at);
        history.push({
          stage: 'quality_check',
          completed: true,
          timestamp: new Date(completedTime.getTime() - 30 * 60000).toISOString(),
          notes: 'Quality inspection completed'
        });
        history.push({
          stage: 'completed',
          completed: true,
          timestamp: request.updated_at,
          notes: 'Service request completed successfully'
        });
      }
    }

    return history;
  };

  const calculateEstimatedCompletion = (request) => {
    const stages = serviceStages;
    const currentStageIndex = stages.findIndex(s => s.key === determineCurrentStage(request));
    const remainingStages = stages.slice(currentStageIndex + 1);

    let totalMinutes = 0;
    remainingStages.forEach(stage => {
      if (stage.estimatedTime === 'Done') return;
      if (stage.estimatedTime.includes('min')) {
        totalMinutes += parseInt(stage.estimatedTime);
      } else if (stage.estimatedTime.includes('hours')) {
        const hours = parseInt(stage.estimatedTime.split('-')[1]);
        totalMinutes += hours * 60;
      }
    });

    const now = new Date();
    const estimatedCompletion = new Date(now.getTime() + totalMinutes * 60000);
    return estimatedCompletion;
  };

  const generateTechnicianInfo = (request) => {
    if (!request.assigned_to) return null;

    return {
      name: request.assigned_to || 'Technician Team',
      phone: '+63 912 345 6789',
      photo: '/technician-avatar.jpg',
      rating: 4.8,
      specialties: ['Pipe Repair', 'Leak Detection', 'Installation'],
      currentLocation: 'En route to ' + (request.location || 'your address')
    };
  };

  const generateRealTimeLocation = (request) => {
    if (determineCurrentStage(request) === 'dispatched') {
      return {
        lat: 8.1580 + (Math.random() - 0.5) * 0.01,
        lng: 124.6100 + (Math.random() - 0.5) * 0.01,
        accuracy: 10,
        lastUpdate: new Date().toISOString(),
        status: 'Moving'
      };
    }
    return null;
  };

  const toggleRequestExpansion = (requestId) => {
    const newExpanded = new Set(expandedRequests);
    if (newExpanded.has(requestId)) {
      newExpanded.delete(requestId);
    } else {
      newExpanded.add(requestId);
    }
    setExpandedRequests(newExpanded);
  };

  const getStageColor = (stageKey) => {
    const stage = serviceStages.find(s => s.key === stageKey);
    return stage ? stage.color : 'gray';
  };

  const formatTimeRemaining = (estimatedTime) => {
    const now = new Date();
    const diff = estimatedTime - now;
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center h-96">
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin"></div>
              <p className="text-slate-600 font-bold">Loading Service Tracking...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-4xl font-black text-slate-900 mb-2">Multi-Stage Service Tracking</h1>
          <p className="text-slate-600 font-bold uppercase tracking-[0.2em] text-sm">Real-time Service Request Monitoring</p>
          {realTimeUpdates > 0 && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="inline-flex items-center gap-2 mt-2 px-3 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-sm font-bold"
            >
              <Zap className="w-4 h-4" />
              {realTimeUpdates} Live Updates
            </motion.div>
          )}
        </motion.div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          {['all', 'Open', 'In Progress', 'Resolved'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-4 py-2 rounded-xl font-bold text-sm transition-all ${filterStatus === status
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20'
                  : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200'
                }`}
            >
              {status === 'all' ? 'All Requests' : status}
            </button>
          ))}
        </div>

        {/* Service Requests List */}
        <div className="space-y-4">
          <AnimatePresence>
            {serviceRequests.map((request, index) => (
              <motion.div
                key={request.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ delay: index * 0.1 }}
                className="bg-white rounded-2xl shadow-xl border border-slate-100 overflow-hidden"
              >
                {/* Request Header */}
                <div
                  className="p-6 cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => toggleRequestExpansion(request.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 bg-${getStageColor(request.currentStage)}-100 rounded-xl flex items-center justify-center`}>
                        {React.createElement(serviceStages.find(s => s.key === request.currentStage)?.icon || Clock, {
                          className: `w-6 h-6 text-${getStageColor(request.currentStage)}-600`
                        })}
                      </div>
                      <div>
                        <h3 className="text-lg font-black text-slate-900">
                          {request.type || 'Water Service Request'}
                        </h3>
                        <p className="text-sm font-bold text-slate-600">
                          {request.location || 'Location not specified'} •
                          Request #{request.id?.slice(0, 8)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-xs font-bold text-slate-500">ESTIMATED COMPLETION</p>
                        <p className="text-sm font-black text-slate-900">
                          {formatTimeRemaining(request.estimatedCompletion)}
                        </p>
                      </div>
                      {expandedRequests.has(request.id) ?
                        <ChevronDown className="w-5 h-5 text-slate-400" /> :
                        <ChevronRight className="w-5 h-5 text-slate-400" />
                      }
                    </div>
                  </div>
                </div>

                {/* Expanded Content */}
                <AnimatePresence>
                  {expandedRequests.has(request.id) && (
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{ height: 'auto' }}
                      exit={{ height: 0 }}
                      className="border-t border-slate-100"
                    >
                      <div className="p-6 space-y-6">
                        {/* Progress Stages */}
                        <div>
                          <h4 className="text-sm font-black text-slate-700 mb-4">SERVICE PROGRESS</h4>
                          <div className="relative">
                            {serviceStages.map((stage, stageIndex) => {
                              const isCompleted = request.stageHistory.some(h => h.stage === stage.key);
                              const isCurrent = stage.key === request.currentStage;
                              const Icon = stage.icon;

                              return (
                                <div key={stage.key} className="flex items-start gap-4 mb-6">
                                  <div className="relative">
                                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isCompleted ? `bg-${stage.color}-600` :
                                        isCurrent ? `bg-${stage.color}-100 border-2 border-${stage.color}-600` :
                                          'bg-slate-100'
                                      }`}>
                                      <Icon className={`w-5 h-5 ${isCompleted ? 'text-white' :
                                          isCurrent ? `text-${stage.color}-600` :
                                            'text-slate-400'
                                        }`} />
                                    </div>
                                    {stageIndex < serviceStages.length - 1 && (
                                      <div className={`absolute top-10 left-5 w-0.5 h-16 ${isCompleted ? `bg-${stage.color}-200` : 'bg-slate-200'
                                        }`} />
                                    )}
                                  </div>
                                  <div className="flex-1">
                                    <h5 className={`font-bold ${isCompleted ? 'text-slate-900' :
                                        isCurrent ? `text-${stage.color}-600` :
                                          'text-slate-400'
                                      }`}>
                                      {stage.label}
                                    </h5>
                                    <p className="text-sm text-slate-600 mt-1">{stage.description}</p>
                                    {isCompleted && (
                                      <div className="flex items-center gap-2 mt-2">
                                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                                        <span className="text-xs font-bold text-emerald-600">Completed</span>
                                        <span className="text-xs text-slate-500">
                                          • {new Date(request.stageHistory.find(h => h.stage === stage.key)?.timestamp).toLocaleString()}
                                        </span>
                                      </div>
                                    )}
                                    {isCurrent && (
                                      <div className="flex items-center gap-2 mt-2">
                                        <div className="w-2 h-2 bg-amber-500 rounded-full animate-pulse"></div>
                                        <span className="text-xs font-bold text-amber-600">In Progress</span>
                                        <span className="text-xs text-slate-500">
                                          • Est. {stage.estimatedTime}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Technician Information */}
                        {request.technicianInfo && (
                          <div>
                            <h4 className="text-sm font-black text-slate-700 mb-4">ASSIGNED TECHNICIAN</h4>
                            <div className="bg-slate-50 rounded-xl p-4">
                              <div className="flex items-center gap-4">
                                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                                  <User className="w-6 h-6 text-blue-600" />
                                </div>
                                <div className="flex-1">
                                  <h5 className="font-black text-slate-900">{request.technicianInfo.name}</h5>
                                  <div className="flex items-center gap-4 mt-1">
                                    <span className="text-sm text-slate-600">⭐ {request.technicianInfo.rating}</span>
                                    <span className="text-sm text-slate-600">{request.technicianInfo.phone}</span>
                                  </div>
                                  <p className="text-xs text-slate-500 mt-1">
                                    {request.technicianInfo.specialties.join(' • ')}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-xs font-bold text-emerald-600">EN ROUTE</p>
                                  <p className="text-sm font-bold text-slate-900">
                                    {request.technicianInfo.currentLocation}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Real-time Location (if dispatched) */}
                        {request.realTimeLocation && (
                          <div>
                            <h4 className="text-sm font-black text-slate-700 mb-4">REAL-TIME LOCATION</h4>
                            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                              <div className="flex items-center gap-3">
                                <MapPin className="w-5 h-5 text-amber-600" />
                                <div>
                                  <p className="font-bold text-amber-900">Technician Location Updated</p>
                                  <p className="text-sm text-amber-700">
                                    Last update: {new Date(request.realTimeLocation.lastUpdate).toLocaleTimeString()}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex flex-wrap gap-3">
                          <button className="px-4 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors flex items-center gap-2">
                            <Phone className="w-4 h-4" />
                            Contact Technician
                          </button>
                          <button className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors flex items-center gap-2">
                            <MessageSquare className="w-4 h-4" />
                            Send Message
                          </button>
                          <button className="px-4 py-2 bg-slate-100 text-slate-700 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors flex items-center gap-2">
                            <FileText className="w-4 h-4" />
                            View Details
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

        {serviceRequests.length === 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-12"
          >
            <div className="w-24 h-24 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Timer className="w-12 h-12 text-slate-400" />
            </div>
            <h3 className="text-xl font-black text-slate-900 mb-2">No Service Requests Found</h3>
            <p className="text-slate-600 font-bold">No active service requests match your current filter.</p>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default MultiStageServiceTracking;
