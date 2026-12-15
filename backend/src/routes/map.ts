import { getFirestore } from '../config/firebase';
/**
 * Map API Routes
 * PRD: 5.2 Community Pulse Map API endpoints
 */

import { Router, Request, Response, NextFunction } from 'express';
import { verifyToken } from './auth';
import { getMapLayers, getHexagonDetails, getNearbyVolunteers } from '../services/mapAggregation';
import { createError } from '../middleware/errorHandler';

const mapRouter = Router();

/**
 * GET /api/map/layers
 * Get all map layers (active, in-progress, resolved)
 */
mapRouter.get('/layers', verifyToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Optional bounds filtering
    const bounds = req.query.bounds ? JSON.parse(req.query.bounds as string) : undefined;
    
    const layers = await getMapLayers(bounds);
    
    res.json({
      success: true,
      data: layers,
    });
  } catch (error: any) {
    console.error('Get map layers error:', error);
    next(createError('Failed to fetch map layers', 500, 'MAP_LAYERS_ERROR'));
  }
});

/**
 * GET /api/map/hexagon/:hexId
 * Get detailed data for a specific hexagon
 */
mapRouter.get('/hexagon/:hexId', verifyToken, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { hexId } = req.params;
    
    if (!hexId) {
      throw createError('Hexagon ID required', 400, 'MISSING_HEX_ID');
    }
    
    const hexagonData = await getHexagonDetails(hexId);
    
    if (!hexagonData) {
      throw createError('Hexagon not found or has no active needs', 404, 'HEX_NOT_FOUND');
    }
    
    // Get nearby volunteers count
    const volunteersCount = await getNearbyVolunteers(hexId);
    hexagonData.nearbyVolunteers = volunteersCount;
    
    res.json({
      success: true,
      data: hexagonData,
    });
  } catch (error: any) {
    console.error('Get hexagon details error:', error);
    if (error.statusCode) {
      next(error);
    } else {
      next(createError('Failed to fetch hexagon details', 500, 'HEX_DETAILS_ERROR'));
    }
  }
});

/**
 * GET /api/map/stats
 * Get overall map statistics
 */
mapRouter.get('/stats', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const layers = await getMapLayers();
    
    const stats = {
      totalActiveNeeds: layers.active.totalNeeds,
      totalInProgress: layers.inProgress.totalNeeds,
      totalResolved: layers.resolved.totalNeeds,
      activeHexagons: layers.active.hexagons.length,
      criticalHexagons: layers.active.hexagons.filter(h => h.dominantUrgency === 'critical').length,
      highUrgencyHexagons: layers.active.hexagons.filter(h => h.dominantUrgency === 'high').length,
      lastUpdated: layers.active.lastUpdated,
    };
    
    res.json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    console.error('Get map stats error:', error);
    next(createError('Failed to fetch map statistics', 500, 'MAP_STATS_ERROR'));
  }
});

// Return totals only. Keep names, exact positions, IDs and case details private.
mapRouter.get('/impact', async (req, res, next) => {
  try {
    const db = getFirestore();
    const [reports, tasks] = await Promise.all([
      db.collection('needReports').orderBy('createdAt', 'desc').limit(500).select('status','location.district','isPrivate').get(),
      db.collection('dispatchTasks').limit(500).select('status','needReportId').get()
    ]);
    const district = String(req.query.district || '').toLowerCase();
    const included = reports.docs.filter(d => !d.get('isPrivate') && (!district ||
      String(d.get('location.district') || '').toLowerCase().replace(/[^a-z0-9]+/g,'-') === district));
    const ids = new Set(included.map(d => d.id));
    const related = tasks.docs.filter(d => ids.has(d.get('needReportId')));
    res.set('Cache-Control','public, s-maxage=120');
    res.json({success:true,data:{
      reports:included.length, resolved:included.filter(d => d.get('status') === 'resolved').length,
      tasks:related.length, completed:related.filter(d => d.get('status') === 'completed').length,
      escalated:related.filter(d => d.get('status') === 'escalated').length
    }});
  } catch (err) { next(err); }
});

export default mapRouter;
